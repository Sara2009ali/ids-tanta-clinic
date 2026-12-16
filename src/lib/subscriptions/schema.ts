import { z } from "zod";
import { PAYMOB_FREQUENCIES } from "@/lib/subscriptions/access";

const name = z
  .string()
  .trim()
  .min(1, "Enter the plan name")
  .max(60, "Keep it under 60 characters");

export const planFormSchema = z.object({
  name_en: name,
  name_ar: name,
  price_egp: z.coerce
    .number({ message: "Enter the price" })
    .positive("Enter the price")
    .max(1_000_000, "Enter a smaller amount")
    .refine((value) => Number.isInteger(Math.round(value * 100)) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
      message: "Use at most two decimal places",
    }),
  frequency_days: z.coerce
    .number()
    .refine((value) => (PAYMOB_FREQUENCIES as readonly number[]).includes(value), { message: "Choose how often it renews" }),
});

export type PlanFormValues = z.infer<typeof planFormSchema>;

export function planFormValuesFromFormData(formData: FormData) {
  const get = (key: string) => (formData.get(key) ?? "").toString();
  return {
    name_en: get("name_en"),
    name_ar: get("name_ar"),
    price_egp: get("price_egp"),
    frequency_days: get("frequency_days"),
  };
}

export const trialDaysSchema = z.coerce.number().int("Enter a whole number").min(0, "Between 0 and 90 days").max(90, "Between 0 and 90 days");
