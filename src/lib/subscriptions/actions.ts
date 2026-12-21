"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { localizedFieldErrors, tr } from "@/lib/i18n/server-messages";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaff } from "@/lib/auth/session";
import { ensurePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { isDemoClinic } from "@/lib/demo/config";
import { writeAuditLog } from "@/lib/audit/log";
import { getPaymobConfig } from "@/lib/paymob/config";
import { cancelPaymobSubscription, createPaymobPlan, createSubscriptionIntention, setPaymobPlanActive } from "@/lib/paymob/api";
import { planFormSchema, planFormValuesFromFormData, trialDaysSchema } from "@/lib/subscriptions/schema";

export interface SubscriptionActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: boolean;
  /** Paymob checkout page to send the browser to. */
  checkoutUrl?: string;
}

async function authorizeClinicAdmin() {
  const authz = await ensurePermission(PERMISSIONS.SETTINGS_MANAGE);
  if (!authz.ok) return { error: await tr(authz.error) } as const;
  if (!authz.staff.clinic_id) return { error: await tr("Your account isn't assigned to a clinic yet.") } as const;
  return { staff: authz.staff, clinicId: authz.staff.clinic_id } as const;
}

async function authorizeSuperAdmin() {
  const staff = await getCurrentStaff();
  if (!staff || staff.role !== "super_admin") return { error: await tr("You don't have permission to perform this action.") } as const;
  return { staff } as const;
}

/** Creates a pending checkout and returns Paymob's hosted payment page for it. */
export async function startSubscriptionCheckout(planId: string): Promise<SubscriptionActionState> {
  const auth = await authorizeClinicAdmin();
  if ("error" in auth) return { error: auth.error };
  if (isDemoClinic(auth.clinicId)) return { error: await tr("This isn't available in the demo clinic.") };
  if (!z.uuid().safeParse(planId).success) return { error: await tr("Invalid value") };
  const config = getPaymobConfig();
  if (!config) return { error: await tr("Online payment isn't set up yet.") };

  const supabase = await createClient();
  const [{ data: plan }, { data: clinic }, { data: user }] = await Promise.all([
    supabase.from("subscription_plans").select("id, name_en, price_egp, paymob_plan_id, is_active").eq("id", planId).maybeSingle(),
    supabase.from("clinics").select("name, phone").eq("id", auth.clinicId).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  if (!plan || !plan.is_active || !plan.paymob_plan_id) return { error: await tr("That plan isn't available.") };
  const email = user.user?.email;
  if (!email) return { error: await tr("Couldn't start the payment. Please try again.") };

  const specialReference = `dentra-${randomUUID()}`;
  const amountCents = Math.round(Number(plan.price_egp) * 100);
  const { data: checkout, error: insertError } = await supabase
    .from("subscription_checkouts")
    .insert({
      clinic_id: auth.clinicId,
      plan_id: plan.id,
      special_reference: specialReference,
      amount_egp: plan.price_egp,
      created_by: auth.staff.id,
    })
    .select("id")
    .single();
  if (insertError || !checkout) {
    console.error("startSubscriptionCheckout: insert failed", insertError);
    return { error: await tr("Couldn't start the payment. Please try again.") };
  }

  const [firstName, ...rest] = auth.staff.full_name.trim().split(/\s+/);
  const admin = createAdminClient();
  try {
    const { intentionId, checkoutUrl } = await createSubscriptionIntention(config, {
      amountCents,
      itemName: `Dentra ${plan.name_en}`,
      paymobPlanId: plan.paymob_plan_id,
      specialReference,
      billing: {
        firstName: firstName || clinic?.name || "Clinic",
        lastName: rest.join(" ") || clinic?.name || "Clinic",
        email,
        phone: clinic?.phone?.trim() || "NA",
      },
      extras: { clinic_id: auth.clinicId, plan_id: plan.id },
    });
    await admin.from("subscription_checkouts").update({ intention_id: intentionId }).eq("id", checkout.id);
    await writeAuditLog(supabase, {
      clinicId: auth.clinicId,
      actorId: auth.staff.id,
      action: "subscription.checkout_started",
      entityType: "subscription_checkout",
      entityId: checkout.id,
      changes: { plan: plan.name_en, amount_egp: plan.price_egp },
    });
    return { success: true, checkoutUrl };
  } catch (error) {
    console.error("startSubscriptionCheckout: Paymob intention failed", error);
    await admin.from("subscription_checkouts").update({ status: "failed" }).eq("id", checkout.id);
    return { error: await tr("Couldn't start the payment. Please try again.") };
  }
}

/** Stops future renewals; the clinic keeps access until the paid period ends. */
export async function cancelClinicSubscription(): Promise<SubscriptionActionState> {
  const auth = await authorizeClinicAdmin();
  if ("error" in auth) return { error: auth.error };
  if (isDemoClinic(auth.clinicId)) return { error: await tr("This isn't available in the demo clinic.") };
  const config = getPaymobConfig();
  if (!config) return { error: await tr("Online payment isn't set up yet.") };

  const supabase = await createClient();
  const { data: subscription } = await supabase
    .from("clinic_subscriptions")
    .select("status, paymob_subscription_id")
    .eq("clinic_id", auth.clinicId)
    .maybeSingle();
  if (!subscription?.paymob_subscription_id || !["active", "past_due"].includes(subscription.status)) {
    return { error: await tr("There's no renewing subscription to cancel.") };
  }
  try {
    await cancelPaymobSubscription(config, subscription.paymob_subscription_id);
  } catch (error) {
    console.error("cancelClinicSubscription: Paymob cancel failed", error);
    return { error: await tr("Couldn't cancel the subscription. Please try again.") };
  }
  await createAdminClient().from("clinic_subscriptions").update({ status: "canceled" }).eq("clinic_id", auth.clinicId);
  await writeAuditLog(supabase, {
    clinicId: auth.clinicId,
    actorId: auth.staff.id,
    action: "subscription.canceled",
    entityType: "clinic_subscription",
    entityId: auth.clinicId,
  });
  revalidatePath("/", "layout");
  return { success: true };
}

// ---------------------------------------------------------------------------
// Super admin: plans and trial length
// ---------------------------------------------------------------------------

export async function createPlan(formData: FormData): Promise<SubscriptionActionState> {
  const auth = await authorizeSuperAdmin();
  if ("error" in auth) return { error: auth.error };
  const parsed = planFormSchema.safeParse(planFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("subscription_plans").insert(parsed.data).select("id").single();
  if (error || !data) {
    console.error("createPlan failed", error);
    return { error: await tr("Couldn't save the plan. Please try again.") };
  }
  // Mirror it in Paymob now if payments are set up; otherwise "Connect to Paymob" later.
  if (getPaymobConfig()) return connectPlanToPaymob(data.id);
  revalidatePath("/settings/plans");
  return { success: true };
}

/** Creates the plan in Paymob (needed before clinics can subscribe to it). */
export async function connectPlanToPaymob(planId: string): Promise<SubscriptionActionState> {
  const auth = await authorizeSuperAdmin();
  if ("error" in auth) return { error: auth.error };
  if (!z.uuid().safeParse(planId).success) return { error: await tr("Invalid value") };
  const config = getPaymobConfig();
  if (!config) return { error: await tr("Online payment isn't set up yet.") };

  const supabase = await createClient();
  const { data: plan } = await supabase
    .from("subscription_plans")
    .select("id, name_en, price_egp, frequency_days, paymob_plan_id")
    .eq("id", planId)
    .maybeSingle();
  if (!plan) return { error: await tr("That plan isn't available.") };
  if (plan.paymob_plan_id) return { success: true };
  try {
    const paymobPlanId = await createPaymobPlan(config, {
      name: `Dentra ${plan.name_en}`,
      frequencyDays: plan.frequency_days,
      amountCents: Math.round(Number(plan.price_egp) * 100),
    });
    const { error } = await supabase.from("subscription_plans").update({ paymob_plan_id: paymobPlanId }).eq("id", plan.id);
    if (error) throw error;
  } catch (error) {
    console.error("connectPlanToPaymob failed", error);
    revalidatePath("/settings/plans");
    return { error: await tr("The plan was saved, but Paymob didn't accept it. Try connecting it to Paymob again.") };
  }
  revalidatePath("/settings/plans");
  return { success: true };
}

export async function setPlanActive(planId: string, active: boolean): Promise<SubscriptionActionState> {
  const auth = await authorizeSuperAdmin();
  if ("error" in auth) return { error: auth.error };
  if (!z.uuid().safeParse(planId).success) return { error: await tr("Invalid value") };
  const supabase = await createClient();
  const { data: plan } = await supabase.from("subscription_plans").select("paymob_plan_id").eq("id", planId).maybeSingle();
  if (!plan) return { error: await tr("That plan isn't available.") };
  const config = getPaymobConfig();
  if (plan.paymob_plan_id && config) {
    try {
      await setPaymobPlanActive(config, plan.paymob_plan_id, active);
    } catch (error) {
      console.error("setPlanActive: Paymob failed", error);
      return { error: await tr("Couldn't save the plan. Please try again.") };
    }
  }
  const { error } = await supabase.from("subscription_plans").update({ is_active: active }).eq("id", planId);
  if (error) {
    console.error("setPlanActive failed", error);
    return { error: await tr("Couldn't save the plan. Please try again.") };
  }
  revalidatePath("/settings/plans");
  return { success: true };
}

export async function updateTrialDays(formData: FormData): Promise<SubscriptionActionState> {
  const auth = await authorizeSuperAdmin();
  if ("error" in auth) return { error: auth.error };
  const parsed = trialDaysSchema.safeParse(formData.get("trial_days"));
  if (!parsed.success) return { error: await tr("Between 0 and 90 days") };
  const supabase = await createClient();
  const { error } = await supabase.from("billing_settings").update({ trial_days: parsed.data }).eq("id", true);
  if (error) {
    console.error("updateTrialDays failed", error);
    return { error: await tr("Couldn't save. Please try again.") };
  }
  revalidatePath("/settings/plans");
  return { success: true };
}
