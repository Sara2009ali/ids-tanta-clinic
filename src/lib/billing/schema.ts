import { z } from "zod";

const trimmedOptional = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

export const invoiceItemInputSchema = z.object({
  description: z.string().trim().min(1, "Enter a description"),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  unit_price: z.coerce.number().min(0, "Unit price can't be negative"),
  discount_amount: z.coerce.number().min(0, "Discount can't be negative").default(0),
  // Which visit_types (Procedures Catalog) row this line came from, if any
  // — null for a custom (non-catalog) item. See
  // 0023_invoice_items_visit_type.sql. Purely a provenance link:
  // description/unit_price above are
  // always the source of truth for what this line actually charges, both
  // now and forever (see invoiceItemRows() in actions.ts), so no business
  // rule here needs to re-validate this id against the live catalog.
  visit_type_id: z.string().nullable().optional().transform((value) => value || null),
});

export type InvoiceItemInputValues = z.infer<typeof invoiceItemInputSchema>;

const methodEnum = z.enum(["cash", "visa", "bank_transfer", "wallet", "other"]);

export const invoiceFormSchema = z.object({
  patient_id: z.string().min(1, "Select a patient"),
  appointment_id: trimmedOptional,
  tax_percent: z.coerce.number().min(0, "Tax can't be negative").max(100, "Tax can't exceed 100%").default(0),
  notes: trimmedOptional,
  items: z.array(invoiceItemInputSchema).min(1, "Add at least one item"),
});

export type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;

export const paymentFormSchema = z.object({
  amount: z.coerce.number().positive("Enter an amount greater than zero"),
  method: methodEnum,
  reference: trimmedOptional,
  notes: trimmedOptional,
});

export type PaymentFormValues = z.infer<typeof paymentFormSchema>;

/** Reason is required (unlike payment's optional notes) — it's the audit trail's only record of why money went back out. */
export const refundFormSchema = z.object({
  amount: z.coerce.number().positive("Enter an amount greater than zero"),
  method: methodEnum,
  reference: trimmedOptional,
  notes: z.string().trim().min(1, "Explain why this refund is being issued"),
});

export type RefundFormValues = z.infer<typeof refundFormSchema>;

function str(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

/**
 * Parses a submitted invoice form. `items` travels as a JSON string in a
 * hidden input (set by InvoiceFormSheet just before submit) since FormData
 * has no native array/object support — the same reason PatientPicker
 * smuggles its selection through a hidden `patient_id` input rather than a
 * native multi-value field.
 */
export function invoiceFormValuesFromFormData(formData: FormData) {
  const itemsRaw = str(formData, "items") ?? "[]";
  let items: unknown;
  try {
    items = JSON.parse(itemsRaw);
  } catch {
    items = [];
  }

  return {
    patient_id: str(formData, "patient_id") ?? "",
    appointment_id: str(formData, "appointment_id"),
    tax_percent: str(formData, "tax_percent") ?? "0",
    notes: str(formData, "notes"),
    items,
  };
}

export function paymentFormValuesFromFormData(formData: FormData) {
  return {
    amount: str(formData, "amount") ?? "",
    method: str(formData, "method") ?? "cash",
    reference: str(formData, "reference"),
    notes: str(formData, "notes"),
  };
}

export function refundFormValuesFromFormData(formData: FormData) {
  return {
    amount: str(formData, "amount") ?? "",
    method: str(formData, "method") ?? "cash",
    reference: str(formData, "reference"),
    notes: str(formData, "notes"),
  };
}

/** One row of an installment plan as the invoice page submits it (0044_invoice_installments.sql). */
export const installmentPlanSchema = z
  .array(
    z.object({
      due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
      amount: z.coerce.number({ error: "Enter an amount greater than zero" }).positive("Enter an amount greater than zero"),
    }),
  )
  .max(60, "Keep it to 60 installments or fewer");

export type InstallmentPlanValues = z.infer<typeof installmentPlanSchema>;
