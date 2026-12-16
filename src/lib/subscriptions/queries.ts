import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { SubscriptionStatus } from "@/lib/subscriptions/access";

export interface PlanRow {
  id: string;
  name_en: string;
  name_ar: string;
  price_egp: number;
  frequency_days: number;
  paymob_plan_id: number | null;
  is_active: boolean;
}

export interface ClinicSubscription {
  status: SubscriptionStatus;
  trial_ends_at: string | null;
  current_period_end: string | null;
  paymob_subscription_id: number | null;
  plan: PlanRow | null;
}

const PLAN_COLUMNS = "id, name_en, name_ar, price_egp, frequency_days, paymob_plan_id, is_active";

/** The signed-in clinic's subscription (RLS limits it to their own); null for super admins / no row. */
export const getClinicSubscription = cache(async (): Promise<ClinicSubscription | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinic_subscriptions")
    .select(`status, trial_ends_at, current_period_end, paymob_subscription_id, subscription_plans ( ${PLAN_COLUMNS} )`)
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("getClinicSubscription failed", error);
    return null;
  }
  if (!data) return null;
  const { subscription_plans, ...rest } = data as typeof data & { subscription_plans: PlanRow | null };
  return { ...rest, plan: subscription_plans };
});

/** Clinics see active plans; a super admin sees all (RLS). */
export async function listPlans(): Promise<PlanRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subscription_plans")
    .select(PLAN_COLUMNS)
    .order("sort_order")
    .order("price_egp");
  if (error) {
    console.error("listPlans failed", error);
    return [];
  }
  return data ?? [];
}

export interface CheckoutRow {
  id: string;
  created_at: string;
  amount_egp: number;
  status: string;
  plan_name_en: string;
  plan_name_ar: string;
}

export async function listCheckouts(): Promise<CheckoutRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subscription_checkouts")
    .select("id, created_at, amount_egp, status, subscription_plans ( name_en, name_ar )")
    .order("created_at", { ascending: false })
    .limit(24);
  if (error) {
    console.error("listCheckouts failed", error);
    return [];
  }
  return (data ?? []).map((row) => {
    const plan = row.subscription_plans as unknown as { name_en: string; name_ar: string } | null;
    return {
      id: row.id,
      created_at: row.created_at,
      amount_egp: row.amount_egp,
      status: row.status,
      plan_name_en: plan?.name_en ?? "—",
      plan_name_ar: plan?.name_ar ?? "—",
    };
  });
}

export async function getTrialDays(): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.from("billing_settings").select("trial_days").maybeSingle();
  return data?.trial_days ?? 14;
}
