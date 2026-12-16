import "server-only";

import { createClient } from "@/lib/supabase/server";
import { currentBranchId } from "@/lib/branches/queries";
import { sumNetPayments } from "@/lib/billing/calculations";
import type { AuditLogEntry, Invoice, InvoiceItem, InvoiceStatus, Payment } from "@/types/domain";

export interface InvoiceListRow {
  id: string;
  invoice_number: string;
  status: InvoiceStatus;
  total: number;
  paid_amount: number;
  balance_due: number;
  issued_date: string;
  patient_id: string;
  patient_name: string;
  patient_number: string;
}

interface InvoiceListQueryRow {
  id: string;
  invoice_number: string;
  status: InvoiceStatus;
  total: number;
  paid_amount: number;
  balance_due: number;
  issued_date: string;
  patient_id: string;
  patients: { full_name: string; patient_number: string } | null;
}

export interface InvoiceSearchParams {
  status?: InvoiceStatus;
  /** Matched against invoice_number, e.g. "INV-000042" or a partial. */
  query?: string;
  patientId?: string;
  page?: number;
  pageSize?: number;
}

export interface InvoiceSearchResult {
  rows: InvoiceListRow[];
  totalCount: number;
  page: number;
  pageSize: number;
}

/** Paginated invoice list for the Invoice List page and the Billing Dashboard's "recent invoices". */
export async function searchInvoices(params: InvoiceSearchParams = {}): Promise<InvoiceSearchResult> {
  const [supabase, branchId] = await Promise.all([createClient(), currentBranchId()]);
  const page = Math.max(params.page ?? 1, 1);
  const pageSize = params.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("invoices")
    .select(
      "id, invoice_number, status, total, paid_amount, balance_due, issued_date, patient_id, patients ( full_name, patient_number )",
      { count: "exact" },
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (params.status) query = query.eq("status", params.status);
  if (params.patientId) query = query.eq("patient_id", params.patientId);
  // A patient's file shows their invoices from every branch; lists follow the branch being worked in.
  else if (branchId) query = query.eq("branch_id", branchId);
  if (params.query) query = query.ilike("invoice_number", `%${params.query}%`);

  const { data, error, count } = await query.range(from, to);

  if (error) {
    // PGRST103 = page past the end; the page sends the user back to page 1.
    if (error.code !== "PGRST103") console.error("searchInvoices failed", error);
    return { rows: [], totalCount: 0, page, pageSize };
  }

  const rows = ((data ?? []) as unknown as InvoiceListQueryRow[]).map((row) => ({
    id: row.id,
    invoice_number: row.invoice_number,
    status: row.status,
    total: row.total,
    paid_amount: row.paid_amount,
    balance_due: row.balance_due,
    issued_date: row.issued_date,
    patient_id: row.patient_id,
    patient_name: row.patients?.full_name ?? "—",
    patient_number: row.patients?.patient_number ?? "",
  }));

  return { rows, totalCount: count ?? 0, page, pageSize };
}

export interface InvoiceDetail extends Invoice {
  status: InvoiceStatus;
  patient_name: string;
  patient_number: string;
  appointment_scheduled_start: string | null;
  items: InvoiceItem[];
  payments: Payment[];
}

interface InvoiceDetailQueryRow extends Invoice {
  status: InvoiceStatus;
  patients: { full_name: string; patient_number: string } | null;
  appointments: { scheduled_start: string } | null;
}

/** Full invoice detail — the invoice row, its patient/appointment display info, items, and non-voided payment history. */
export async function getInvoiceDetail(id: string): Promise<InvoiceDetail | null> {
  const supabase = await createClient();

  const [invoiceRes, itemsRes, paymentsRes] = await Promise.all([
    supabase
      .from("invoices")
      .select("*, patients ( full_name, patient_number ), appointments ( scheduled_start )")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle(),
    supabase.from("invoice_items").select("*").eq("invoice_id", id).order("created_at", { ascending: true }),
    supabase
      .from("payments")
      .select("*")
      .eq("invoice_id", id)
      .is("deleted_at", null)
      .order("paid_at", { ascending: false }),
  ]);

  if (invoiceRes.error || !invoiceRes.data) {
    if (invoiceRes.error) console.error("getInvoiceDetail failed", invoiceRes.error);
    return null;
  }

  const { patients, appointments, ...invoice } = invoiceRes.data as unknown as InvoiceDetailQueryRow;

  return {
    ...invoice,
    patient_name: patients?.full_name ?? "—",
    patient_number: patients?.patient_number ?? "",
    appointment_scheduled_start: appointments?.scheduled_start ?? null,
    items: itemsRes.data ?? [],
    payments: paymentsRes.data ?? [],
  };
}

/**
 * Invoice-level audit rows (entity_type='invoice', entity_id=invoiceId) plus
 * payment-level rows for payments belonging to this invoice — a payment's
 * own entity_id is the *payment's* id, not the invoice's, so it's matched
 * via jsonb containment on `changes.invoice_id` instead (parameterized by
 * supabase-js, not string-interpolated, unlike a raw `.or()` filter would
 * require). Two queries, run in parallel and merged client-side, same
 * Promise.all convention as everything else in this file.
 */
export async function getInvoiceAuditEntries(invoiceId: string): Promise<AuditLogEntry[]> {
  const supabase = await createClient();

  const [invoiceEventsRes, paymentEventsRes] = await Promise.all([
    supabase
      .from("audit_log")
      .select("*")
      .eq("entity_type", "invoice")
      .eq("entity_id", invoiceId)
      .order("created_at", { ascending: false }),
    supabase
      .from("audit_log")
      .select("*")
      .eq("entity_type", "payment")
      .contains("changes", { invoice_id: invoiceId })
      .order("created_at", { ascending: false }),
  ]);

  if (invoiceEventsRes.error) console.error("getInvoiceAuditEntries: invoice events failed", invoiceEventsRes.error);
  if (paymentEventsRes.error) console.error("getInvoiceAuditEntries: payment events failed", paymentEventsRes.error);

  return [...(invoiceEventsRes.data ?? []), ...(paymentEventsRes.data ?? [])].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export interface PatientPaymentRow extends Payment {
  invoice_number: string;
}

interface PatientPaymentQueryRow extends Payment {
  invoices: { invoice_number: string } | null;
}

/**
 * A patient's payment/refund history across all of their invoices, for the
 * Patient Profile's Payments tab. payments has no patient_id of its own —
 * this joins through the existing invoice_id FK (`invoices!inner`) and
 * filters on the joined row's patient_id, covered by the same RLS policies
 * as every other payments/invoices read (no new policy needed). Capped and
 * unpaginated, same "recent list" shape as getBillingDashboardCounts's
 * recent invoices — see /billing/invoices for the full, filterable list.
 */
export async function getPatientPayments(patientId: string): Promise<PatientPaymentRow[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("payments")
    .select("*, invoices!inner ( invoice_number, patient_id )")
    .eq("invoices.patient_id", patientId)
    .is("deleted_at", null)
    .order("paid_at", { ascending: false })
    .limit(10);

  if (error) {
    console.error("getPatientPayments failed", error);
    return [];
  }

  return ((data ?? []) as unknown as PatientPaymentQueryRow[]).map(({ invoices, ...payment }) => ({
    ...payment,
    invoice_number: invoices?.invoice_number ?? "—",
  }));
}

/**
 * appointment_id -> most recent non-cancelled invoice id, for the Reception
 * Workspace's Create Invoice / View Invoice decision (Phase 5). One batched
 * query for the whole visible schedule rather than one lookup per row —
 * same "fetch broad" convention as getTreatmentRecordsForAppointments().
 *
 * A cancelled invoice doesn't count as "already invoiced": it represents a
 * billing attempt that didn't go through, so the appointment should still
 * offer a fresh Create Invoice rather than only ever linking to a dead
 * record. This is a UX nudge, not a hard block — invoices.appointment_id
 * has no unique constraint, so an intentional second invoice (e.g. a
 * same-visit add-on) always remains possible via the general New Invoice
 * flow regardless of what this map says.
 */
export async function getInvoiceIdsByAppointmentId(appointmentIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (appointmentIds.length === 0) return map;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .select("id, appointment_id")
    .in("appointment_id", appointmentIds)
    .neq("status", "cancelled")
    .is("deleted_at", null)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("getInvoiceIdsByAppointmentId failed", error);
    return map;
  }

  // Ascending order + overwrite-on-set means the map ends up holding each
  // appointment's most recent invoice, without a DISTINCT ON query.
  for (const row of data ?? []) {
    if (row.appointment_id) map.set(row.appointment_id, row.id);
  }

  return map;
}

export interface BillingDashboardCounts {
  /** Sum of balance_due across every unpaid/partially_paid invoice. */
  outstandingTotal: number;
  /** Sum of non-voided payment amounts recorded since the start of this calendar month. */
  paidThisMonth: number;
  unpaidCount: number;
  draftCount: number;
}

/** Billing Dashboard stat cards — one round trip per card, run in parallel. */
export async function getBillingDashboardCounts(): Promise<BillingDashboardCounts> {
  const [supabase, branchId] = await Promise.all([createClient(), currentBranchId()]);
  let outstandingQuery = supabase.from("invoices").select("balance_due").is("deleted_at", null);
  let unpaidQuery = supabase.from("invoices").select("*", { count: "exact", head: true }).is("deleted_at", null);
  let draftQuery = supabase.from("invoices").select("*", { count: "exact", head: true }).is("deleted_at", null);
  if (branchId) {
    outstandingQuery = outstandingQuery.eq("branch_id", branchId);
    unpaidQuery = unpaidQuery.eq("branch_id", branchId);
    draftQuery = draftQuery.eq("branch_id", branchId);
  }
  const paymentsQuery = branchId
    ? supabase.from("payments").select("amount, type, invoices!inner ( branch_id )").eq("invoices.branch_id", branchId)
    : supabase.from("payments").select("amount, type");
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [outstandingRes, paidRes, unpaidCountRes, draftCountRes] = await Promise.all([
    outstandingQuery.in("status", ["unpaid", "partially_paid"]),
    paymentsQuery.is("deleted_at", null).gte("paid_at", monthStart.toISOString()),
    unpaidQuery.eq("status", "unpaid"),
    draftQuery.eq("status", "draft"),
  ]);

  const outstandingTotal = (outstandingRes.data ?? []).reduce((sum, row) => sum + Number(row.balance_due), 0);
  // Nets refunds out via the shared netPaymentAmount() definition instead of
  // summing every row's amount as positive — see its doc comment for why
  // `type` must be consulted.
  const paidThisMonth = sumNetPayments(paidRes.data ?? []);

  return {
    outstandingTotal,
    paidThisMonth,
    unpaidCount: unpaidCountRes.count ?? 0,
    draftCount: draftCountRes.count ?? 0,
  };
}

export interface InvoiceInstallmentRow {
  id: string;
  sequence: number;
  due_date: string;
  amount: number;
}

/** An invoice's installment plan in due order; empty when it has none. */
export async function getInvoiceInstallments(invoiceId: string): Promise<InvoiceInstallmentRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoice_installments")
    .select("id, sequence, due_date, amount")
    .eq("invoice_id", invoiceId)
    .order("due_date", { ascending: true })
    .order("sequence", { ascending: true });

  if (error) {
    console.error("getInvoiceInstallments failed", error);
    return [];
  }
  return (data ?? []).map((row) => ({ ...row, amount: Number(row.amount) }));
}
