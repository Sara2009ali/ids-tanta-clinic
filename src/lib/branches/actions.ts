"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { localizedFieldErrors, tr } from "@/lib/i18n/server-messages";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth/session";
import { ensurePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { writeAuditLog } from "@/lib/audit/log";
import { BRANCH_COOKIE, branchFormSchema, branchFormValuesFromFormData } from "@/lib/branches/schema";

export interface BranchActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: boolean;
  /** The new branch, from createBranch. */
  branchId?: string;
}

const DUPLICATE_KEY = "23505";

/** Switches the branch the user is working in (null = all branches). Kept per browser for a year. */
export async function setCurrentBranch(branchId: string | null): Promise<BranchActionState> {
  await requireStaff();
  const store = await cookies();
  if (!branchId) {
    store.delete(BRANCH_COOKIE);
  } else {
    if (!z.uuid().safeParse(branchId).success) return { error: await tr("Invalid value") };
    const supabase = await createClient();
    const { data } = await supabase.from("branches").select("id").eq("id", branchId).eq("is_active", true).maybeSingle();
    if (!data) return { error: await tr("That branch isn't available.") };
    store.set(BRANCH_COOKIE, branchId, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });
  }
  revalidatePath("/", "layout");
  return { success: true };
}

async function authorize() {
  const authz = await ensurePermission(PERMISSIONS.SETTINGS_MANAGE);
  if (!authz.ok) return { error: await tr(authz.error) } as const;
  if (!authz.staff.clinic_id) return { error: await tr("Your account isn't assigned to a clinic yet.") } as const;
  return { staff: authz.staff, clinicId: authz.staff.clinic_id } as const;
}

export async function createBranch(formData: FormData): Promise<BranchActionState> {
  const auth = await authorize();
  if ("error" in auth) return { error: auth.error };
  const parsed = branchFormSchema.safeParse(branchFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("branches")
    .insert({ clinic_id: auth.clinicId, name: parsed.data.name, address: parsed.data.address ?? null, phone: parsed.data.phone ?? null })
    .select("id")
    .single();
  if (error) {
    if (error.code === DUPLICATE_KEY) return { error: await tr("There's already a branch with this name.") };
    console.error("createBranch failed", error);
    return { error: await tr("Couldn't save the branch. Please try again.") };
  }
  await writeAuditLog(supabase, {
    clinicId: auth.clinicId,
    actorId: auth.staff.id,
    action: "branch.created",
    entityType: "branch",
    entityId: data.id,
    changes: { name: parsed.data.name },
  });
  revalidatePath("/", "layout");
  return { success: true, branchId: data.id };
}

export async function updateBranch(branchId: string, formData: FormData): Promise<BranchActionState> {
  const auth = await authorize();
  if ("error" in auth) return { error: auth.error };
  const parsed = branchFormSchema.safeParse(branchFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("branches")
    .update({ name: parsed.data.name, address: parsed.data.address ?? null, phone: parsed.data.phone ?? null })
    .eq("id", branchId);
  if (error) {
    if (error.code === DUPLICATE_KEY) return { error: await tr("There's already a branch with this name.") };
    console.error("updateBranch failed", error);
    return { error: await tr("Couldn't save the branch. Please try again.") };
  }
  await writeAuditLog(supabase, {
    clinicId: auth.clinicId,
    actorId: auth.staff.id,
    action: "branch.updated",
    entityType: "branch",
    entityId: branchId,
    changes: { name: parsed.data.name },
  });
  revalidatePath("/", "layout");
  return { success: true };
}

/** Makes a branch the default (where records go when no branch is chosen). */
export async function makeDefaultBranch(branchId: string): Promise<BranchActionState> {
  const auth = await authorize();
  if ("error" in auth) return { error: auth.error };
  const supabase = await createClient();
  const { error } = await supabase.from("branches").update({ is_default: true, is_active: true }).eq("id", branchId);
  if (error) {
    console.error("makeDefaultBranch failed", error);
    return { error: await tr("Couldn't save the branch. Please try again.") };
  }
  await writeAuditLog(supabase, {
    clinicId: auth.clinicId,
    actorId: auth.staff.id,
    action: "branch.made_default",
    entityType: "branch",
    entityId: branchId,
  });
  revalidatePath("/", "layout");
  return { success: true };
}

/** Closes or reopens a branch. Its history stays; it just stops appearing in pickers. */
export async function setBranchActive(branchId: string, active: boolean): Promise<BranchActionState> {
  const auth = await authorize();
  if ("error" in auth) return { error: auth.error };
  const supabase = await createClient();
  const { data: branch } = await supabase.from("branches").select("is_default").eq("id", branchId).maybeSingle();
  if (!branch) return { error: await tr("That branch isn't available.") };
  if (!active && branch.is_default) return { error: await tr("Make another branch the default before closing this one.") };
  const { error } = await supabase.from("branches").update({ is_active: active }).eq("id", branchId);
  if (error) {
    console.error("setBranchActive failed", error);
    return { error: await tr("Couldn't save the branch. Please try again.") };
  }
  await writeAuditLog(supabase, {
    clinicId: auth.clinicId,
    actorId: auth.staff.id,
    action: active ? "branch.reopened" : "branch.closed",
    entityType: "branch",
    entityId: branchId,
  });
  revalidatePath("/", "layout");
  return { success: true };
}
