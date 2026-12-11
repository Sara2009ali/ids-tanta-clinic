import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createNotification, getStaffIdsWithPermission } from "@/lib/notifications/service";
import { buildInstallmentOverdueNotification } from "@/lib/notifications/events";
import { allocateInstallments } from "@/lib/billing/installments";
import { formatCurrency } from "@/lib/billing/format";
import { localDateString } from "@/lib/scheduler/timezone";
import { PERMISSIONS } from "@/lib/authz/permissions";
import type { SchedulerJobResult } from "@/lib/scheduler/registry";

interface InstallmentQueryRow {
  id: string;
  clinic_id: string;
  invoice_id: string;
  sequence: number;
  due_date: string;
  amount: number;
  invoices: {
    invoice_number: string;
    status: string;
    paid_amount: number;
    deleted_at: string | null;
    patients: { full_name: string } | null;
  } | null;
  clinics: { timezone: string } | null;
}

/**
 * Alerts billing staff once per installment whose due date has passed
 * (in the clinic's own day) while the invoice's payments don't cover it.
 * Runs with the service-role client like the other scheduler jobs: clinic
 * scope comes from each row, never from the request.
 *
 * Every installment of an open invoice is loaded because "is it paid" is
 * decided by allocating the invoice's paid_amount across ALL of its
 * installments in order (lib/billing/installments.ts), not per row.
 */
export async function runOverdueInstallmentsJob(): Promise<SchedulerJobResult> {
  const admin = createAdminClient();
  const now = new Date();

  const { data, error } = await admin
    .from("invoice_installments")
    .select(
      "id, clinic_id, invoice_id, sequence, due_date, amount, invoices!inner ( invoice_number, status, paid_amount, deleted_at, patients ( full_name ) ), clinics ( timezone )",
    )
    .in("invoices.status", ["unpaid", "partially_paid"])
    .is("invoices.deleted_at", null);

  if (error) {
    return { ok: false, message: `Failed to load installments: ${error.message}` };
  }

  const byInvoice = new Map<string, InstallmentQueryRow[]>();
  for (const row of (data ?? []) as unknown as InstallmentQueryRow[]) {
    const list = byInvoice.get(row.invoice_id) ?? [];
    list.push(row);
    byInvoice.set(row.invoice_id, list);
  }

  let sent = 0;
  let skipped = 0;
  const recipientsByClinic = new Map<string, string[]>();

  for (const rows of byInvoice.values()) {
    const first = rows[0];
    const invoice = first.invoices;
    const timeZone = first.clinics?.timezone;
    if (!invoice || !timeZone) {
      skipped += rows.length;
      continue;
    }

    const today = localDateString(now, timeZone);
    const allocated = allocateInstallments(
      rows.map((row) => ({ id: row.id, sequence: row.sequence, dueDate: row.due_date, amount: Number(row.amount) })),
      Number(invoice.paid_amount),
      today,
    );

    for (const installment of allocated) {
      if (installment.status !== "overdue") continue;

      let recipients = recipientsByClinic.get(first.clinic_id);
      if (!recipients) {
        recipients = await getStaffIdsWithPermission(admin, first.clinic_id, PERMISSIONS.BILLING_VIEW);
        recipientsByClinic.set(first.clinic_id, recipients);
      }

      const notificationId = await createNotification(
        admin,
        buildInstallmentOverdueNotification({
          clinicId: first.clinic_id,
          installmentId: installment.id,
          invoiceId: first.invoice_id,
          invoiceNumber: invoice.invoice_number,
          patientName: invoice.patients?.full_name ?? "A patient",
          sequence: installment.sequence,
          dueDate: installment.dueDate,
          remainingLabel: formatCurrency(installment.remaining),
          recipientStaffIds: recipients,
        }),
      );
      if (notificationId) sent++;
      else skipped++; // Already alerted (event key) or nobody to notify.
    }
  }

  return { ok: true, message: `overdue_installments: sent ${sent}, skipped ${skipped}` };
}
