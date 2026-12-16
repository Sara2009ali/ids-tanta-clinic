"use server";

import { localizedFieldErrors, tr } from "@/lib/i18n/server-messages";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getBranchContext } from "@/lib/branches/queries";
import { ensurePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { writeAuditLog } from "@/lib/audit/log";
import {
  invoiceFormSchema,
  invoiceFormValuesFromFormData,
  paymentFormSchema,
  paymentFormValuesFromFormData,
  refundFormSchema,
  refundFormValuesFromFormData,
  installmentPlanSchema,
  type InvoiceFormValues,
} from "@/lib/billing/schema";
import { planTotal } from "@/lib/billing/installments";
import {
  canCancelInvoice,
  canEditInvoiceItems,
  canRecordPayment,
  canRefundPayment,
  computeInvoiceTotals,
  computeLineTotal,
} from "@/lib/billing/calculations";
import { formatCurrency } from "@/lib/billing/format";
import { computeLineInsuranceSplit } from "@/lib/insurance/calculations";
import { getPatientBillingInsurance } from "@/lib/insurance/queries";
import type { InvoiceStatus } from "@/types/domain";

export interface InvoiceActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: boolean;
  invoiceId?: string;
}

export interface PaymentActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: boolean;
}


/**
 * `insuranceCoveragePercent` is resolved server-side (getPatientBillingInsurance,
 * called once per save from the values.patient_id — see createInvoice/
 * updateInvoice) and passed in here, never trusted from client input: a
 * client could otherwise submit an inflated insurance_covered_amount
 * directly. Computed once per line through the one insurance calculation
 * path (computeLineInsuranceSplit) and written as a permanent snapshot,
 * the same way line_total already is.
 */
function invoiceItemRows(
  values: InvoiceFormValues,
  invoiceId: string,
  clinicId: string,
  insuranceCoveragePercent: number | null,
) {
  return values.items.map((item) => {
    const lineTotal = computeLineTotal({
      quantity: item.quantity,
      unitPrice: item.unit_price,
      discountAmount: item.discount_amount,
    });
    const insurance = computeLineInsuranceSplit(lineTotal, insuranceCoveragePercent);

    return {
      invoice_id: invoiceId,
      clinic_id: clinicId,
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      discount_amount: item.discount_amount,
      visit_type_id: item.visit_type_id,
      line_total: lineTotal,
      insurance_coverage_percent: insurance.insuranceCoveragePercent,
      insurance_covered_amount: insurance.insuranceCoveredAmount,
      patient_responsibility: insurance.patientResponsibility,
    };
  });
}

function revalidateInvoicePaths(invoiceId?: string) {
  revalidatePath("/billing");
  revalidatePath("/billing/invoices");
  if (invoiceId) revalidatePath(`/billing/invoices/${invoiceId}`);
}

/** Creates a draft invoice with its items in one call — items can't exist without an invoice, so this is two sequential inserts (compensating-delete on failure) matching how createPatient/patient_clinical_info is done, not a DB transaction. */
export async function createInvoice(formData: FormData): Promise<InvoiceActionState> {
  const authz = await ensurePermission(PERMISSIONS.BILLING_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const parsed = invoiceFormSchema.safeParse(invoiceFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }
  const values = parsed.data;

  const supabase = await createClient();
  const { data: invoice, error } = await supabase
    .from("invoices")
    .insert({
      clinic_id: staff.clinic_id,
      patient_id: values.patient_id,
      appointment_id: values.appointment_id ?? null,
      // With an appointment the database uses the appointment's branch.
      ...(values.appointment_id ? {} : { branch_id: (await getBranchContext()).defaultForNew }),
      tax_percent: values.tax_percent,
      notes: values.notes ?? null,
      created_by: staff.id,
    })
    .select()
    .single();

  if (error || !invoice) {
    console.error("createInvoice: insert failed", error);
    return { error: await tr("Couldn't create the invoice. Please try again.") };
  }

  const insurance = await getPatientBillingInsurance(values.patient_id);
  const { error: itemsError } = await supabase
    .from("invoice_items")
    .insert(invoiceItemRows(values, invoice.id, staff.clinic_id, insurance?.coveragePercent ?? null));

  if (itemsError) {
    console.error("createInvoice: items insert failed", itemsError);
    await supabase.from("invoices").delete().eq("id", invoice.id);
    return { error: await tr("Couldn't save the invoice items. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "invoice.created",
    entityType: "invoice",
    entityId: invoice.id,
  });

  revalidateInvoicePaths(invoice.id);
  return { success: true, invoiceId: invoice.id };
}

/** Draft-only: full invoice + item replace. Rejected once the invoice has been issued (see canEditInvoiceItems). */
export async function updateInvoice(invoiceId: string, formData: FormData): Promise<InvoiceActionState> {
  const authz = await ensurePermission(PERMISSIONS.BILLING_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("invoices")
    .select("status")
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    return { error: await tr("Invoice not found.") };
  }
  if (!canEditInvoiceItems(existing.status as InvoiceStatus)) {
    return { error: await tr("Only draft invoices can be edited.") };
  }

  const parsed = invoiceFormSchema.safeParse(invoiceFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }
  const values = parsed.data;

  const { error: updateError } = await supabase
    .from("invoices")
    .update({
      patient_id: values.patient_id,
      appointment_id: values.appointment_id ?? null,
      tax_percent: values.tax_percent,
      notes: values.notes ?? null,
      updated_by: staff.id,
    })
    .eq("id", invoiceId);

  if (updateError) {
    console.error("updateInvoice: update failed", updateError);
    return { error: await tr("Couldn't update the invoice. Please try again.") };
  }

  const { error: deleteItemsError } = await supabase.from("invoice_items").delete().eq("invoice_id", invoiceId);
  if (deleteItemsError) {
    console.error("updateInvoice: item replace (delete) failed", deleteItemsError);
    return { error: await tr("Couldn't update the invoice items. Please try again.") };
  }

  const insurance = await getPatientBillingInsurance(values.patient_id);
  const { error: insertItemsError } = await supabase
    .from("invoice_items")
    .insert(invoiceItemRows(values, invoiceId, staff.clinic_id, insurance?.coveragePercent ?? null));
  if (insertItemsError) {
    console.error("updateInvoice: item replace (insert) failed", insertItemsError);
    return { error: await tr("Couldn't update the invoice items. Please try again.") };
  }

  const totals = computeInvoiceTotals(
    values.items.map((item) => ({
      quantity: item.quantity,
      unitPrice: item.unit_price,
      discountAmount: item.discount_amount,
    })),
    values.tax_percent,
  );

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "invoice.updated",
    entityType: "invoice",
    entityId: invoiceId,
    changes: { tax_percent: values.tax_percent, item_count: values.items.length, total: totals.total },
  });

  revalidateInvoicePaths(invoiceId);
  return { success: true, invoiceId };
}

/** draft -> unpaid. Once issued, items lock (canEditInvoiceItems) and the invoice becomes a fixed record. */
export async function issueInvoice(invoiceId: string): Promise<InvoiceActionState> {
  const authz = await ensurePermission(PERMISSIONS.BILLING_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("invoices")
    .select("status")
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    return { error: await tr("Invoice not found.") };
  }
  if (existing.status !== "draft") {
    return { error: await tr("Only draft invoices can be issued.") };
  }

  const { error } = await supabase
    .from("invoices")
    .update({ status: "unpaid", updated_by: staff.id })
    .eq("id", invoiceId);

  if (error) {
    console.error("issueInvoice: update failed", error);
    return { error: await tr("Couldn't issue the invoice. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "invoice.issued",
    entityType: "invoice",
    entityId: invoiceId,
  });

  revalidateInvoicePaths(invoiceId);
  return { success: true, invoiceId };
}

export async function cancelInvoice(invoiceId: string): Promise<InvoiceActionState> {
  const authz = await ensurePermission(PERMISSIONS.BILLING_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("invoices")
    .select("status, paid_amount")
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    return { error: await tr("Invoice not found.") };
  }
  if (!canCancelInvoice(existing.status as InvoiceStatus, Number(existing.paid_amount))) {
    return {
      error:
        existing.status === "paid" || existing.status === "cancelled"
          ? "Paid or already-cancelled invoices can't be cancelled."
          : "Refund all payments on this invoice before cancelling it.",
    };
  }

  const { error } = await supabase
    .from("invoices")
    .update({ status: "cancelled", updated_by: staff.id })
    .eq("id", invoiceId)
    .is("deleted_at", null);

  if (error) {
    console.error("cancelInvoice: update failed", error);
    return { error: await tr("Couldn't cancel the invoice. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "invoice.cancelled",
    entityType: "invoice",
    entityId: invoiceId,
  });

  revalidateInvoicePaths(invoiceId);
  return { success: true, invoiceId };
}

/**
 * Soft delete — hides the invoice from lists entirely, distinct from cancel
 * (which keeps it visible as a cancelled record). Blocked once any money
 * has been collected against the invoice (mirrors the same paid_amount > 0
 * guard cancelInvoice already enforces): deleting it would make its
 * payments rows — still real, still summed into revenue totals — point at
 * an invoice nobody can find or reconcile against. Refund first, or use
 * Cancel instead.
 */
export async function deleteInvoice(invoiceId: string): Promise<InvoiceActionState> {
  const authz = await ensurePermission(PERMISSIONS.BILLING_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("invoices")
    .select("paid_amount")
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    return { error: await tr("Invoice not found.") };
  }
  if (Number(existing.paid_amount) > 0) {
    return { error: await tr("This invoice has payments recorded against it. Refund them first, or use Cancel instead of Delete.") };
  }

  const { error } = await supabase
    .from("invoices")
    .update({ deleted_at: new Date().toISOString(), updated_by: staff.id })
    .eq("id", invoiceId);

  if (error) {
    console.error("deleteInvoice: update failed", error);
    return { error: await tr("Couldn't delete the invoice. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "invoice.deleted",
    entityType: "invoice",
    entityId: invoiceId,
  });

  revalidateInvoicePaths();
  return { success: true, invoiceId };
}

/** Inserting a payment row fires recalculate_invoice_totals_on_payments (0011_billing.sql), which updates paid_amount/balance_due/status atomically. */
export async function recordPayment(invoiceId: string, formData: FormData): Promise<PaymentActionState> {
  const authz = await ensurePermission(PERMISSIONS.BILLING_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { data: invoice } = await supabase
    .from("invoices")
    .select("status, balance_due")
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!invoice) {
    return { error: await tr("Invoice not found.") };
  }
  if (!canRecordPayment(invoice.status as InvoiceStatus)) {
    return { error: await tr("Payments can't be recorded on this invoice.") };
  }

  const parsed = paymentFormSchema.safeParse(paymentFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }

  const balanceDue = Number(invoice.balance_due);
  if (parsed.data.amount > balanceDue) {
    return {
      error: await tr("Payment exceeds the balance due."),
      fieldErrors: {
        amount: (await tr("Can't record more than the {amount} balance due.")).replace("{amount}", formatCurrency(balanceDue)),
      },
    };
  }

  const { data: payment, error } = await supabase
    .from("payments")
    .insert({
      invoice_id: invoiceId,
      clinic_id: staff.clinic_id,
      amount: parsed.data.amount,
      method: parsed.data.method,
      reference: parsed.data.reference ?? null,
      notes: parsed.data.notes ?? null,
      created_by: staff.id,
    })
    .select()
    .single();

  if (error || !payment) {
    console.error("recordPayment: insert failed", error);
    return { error: await tr("Couldn't record the payment. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "payment.recorded",
    entityType: "payment",
    entityId: payment.id,
    changes: { invoice_id: invoiceId, amount: parsed.data.amount, method: parsed.data.method },
  });

  revalidateInvoicePaths(invoiceId);
  return { success: true };
}

/**
 * Records money returned to the patient as its own payments row
 * (type: 'refund') rather than mutating or voiding the original payment —
 * both the original collection and the refund are real events and must
 * both stay visible in history. recalculate_invoice_totals_on_payments
 * (0012_billing_payment_model.sql) nets it against paid_amount.
 */
export async function refundPayment(invoiceId: string, formData: FormData): Promise<PaymentActionState> {
  const authz = await ensurePermission(PERMISSIONS.BILLING_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { data: invoice } = await supabase
    .from("invoices")
    .select("status, paid_amount")
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!invoice) {
    return { error: await tr("Invoice not found.") };
  }
  if (!canRefundPayment(invoice.status as InvoiceStatus)) {
    return { error: await tr("Refunds can't be recorded on this invoice.") };
  }

  const parsed = refundFormSchema.safeParse(refundFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }

  const paidAmount = Number(invoice.paid_amount);
  if (parsed.data.amount > paidAmount) {
    return {
      error: await tr("Refund exceeds the amount paid."),
      fieldErrors: {
        amount: (await tr("Can't refund more than the {amount} already paid.")).replace("{amount}", formatCurrency(paidAmount)),
      },
    };
  }

  const { data: payment, error } = await supabase
    .from("payments")
    .insert({
      invoice_id: invoiceId,
      clinic_id: staff.clinic_id,
      type: "refund",
      amount: parsed.data.amount,
      method: parsed.data.method,
      reference: parsed.data.reference ?? null,
      notes: parsed.data.notes,
      created_by: staff.id,
    })
    .select()
    .single();

  if (error || !payment) {
    console.error("refundPayment: insert failed", error);
    return { error: await tr("Couldn't record the refund. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "payment.refunded",
    entityType: "payment",
    entityId: payment.id,
    changes: { invoice_id: invoiceId, amount: parsed.data.amount, reason: parsed.data.notes },
  });

  revalidateInvoicePaths(invoiceId);
  return { success: true };
}

/** Soft delete ("void") — payments are never hard-deleted, so history stays reconstructable. */
export async function voidPayment(paymentId: string, invoiceId: string): Promise<PaymentActionState> {
  const authz = await ensurePermission(PERMISSIONS.BILLING_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("payments").update({ deleted_at: new Date().toISOString() }).eq("id", paymentId);

  if (error) {
    console.error("voidPayment: update failed", error);
    return { error: await tr("Couldn't void the payment. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "payment.voided",
    entityType: "payment",
    entityId: paymentId,
    changes: { invoice_id: invoiceId },
  });

  revalidateInvoicePaths(invoiceId);
  return { success: true };
}

export interface InstallmentPlanActionState {
  error?: string;
  success?: boolean;
}

/**
 * Saves (or, with an empty list, removes) an invoice's installment plan.
 * replace_invoice_installments() swaps the whole plan in one transaction
 * and re-checks everything under RLS; the checks here exist to give a
 * clear message before the database has to refuse.
 */
export async function saveInvoiceInstallments(
  invoiceId: string,
  items: Array<{ due_date: string; amount: number | string }>,
): Promise<InstallmentPlanActionState> {
  const authz = await ensurePermission(PERMISSIONS.BILLING_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const parsed = installmentPlanSchema.safeParse(items);
  if (!parsed.success) {
    return { error: await tr(parsed.error.issues[0]?.message ?? "Please fix the highlighted fields.") };
  }

  const supabase = await createClient();
  const { data: invoice } = await supabase
    .from("invoices")
    .select("status, total")
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!invoice) {
    return { error: await tr("Invoice not found.") };
  }
  if (invoice.status !== "unpaid" && invoice.status !== "partially_paid") {
    return { error: await tr("Installments can only be set on an issued invoice that isn't fully paid.") };
  }
  const plan = parsed.data.map((item) => ({ dueDate: item.due_date, amount: item.amount }));
  if (plan.length > 0 && planTotal(plan) !== Number(invoice.total)) {
    return { error: await tr("The installments must add up to the invoice total.") };
  }

  const { error } = await supabase.rpc("replace_invoice_installments", {
    p_invoice_id: invoiceId,
    p_items: parsed.data,
  });

  if (error) {
    console.error("saveInvoiceInstallments: rpc failed", error);
    return { error: await tr("Couldn't save the installment plan. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: plan.length > 0 ? "invoice.installments_set" : "invoice.installments_removed",
    entityType: "invoice",
    entityId: invoiceId,
    changes: { installments: parsed.data },
  });

  revalidateInvoicePaths(invoiceId);
  return { success: true };
}
