"use server";

import { localizedFieldErrors, tr } from "@/lib/i18n/server-messages";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensurePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { isDemoClinic } from "@/lib/demo/config";
import { writeAuditLog } from "@/lib/audit/log";
import { isDuplicateAuthError } from "@/lib/auth/errors";
import { generateTemporaryPassword } from "@/lib/auth/temporary-password";
import { getBranchContext } from "@/lib/branches/queries";
import { decideStaffBranch } from "@/lib/branches/staff-branch";
import {
  staffCreateFormSchema,
  staffCreateFormValuesFromFormData,
  isStaffAssignableRole,
  decideStaffRoleReassignment,
  buildStaffRoleUpdate,
} from "@/lib/staff/schema";
import { createNotification, getStaffIdsWithPermission } from "@/lib/notifications/service";
import { buildStaffInvitedNotification } from "@/lib/notifications/events";

export interface StaffActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: boolean;
  staffId?: string;
  /** Shown to the manager exactly once, never stored. */
  temporaryPassword?: string;
}

const STAFF_PATH = "/settings/staff";
/** Supabase's documented convention for an effectively permanent ban (~100 years) — matches PERMANENT_BAN in doctors/actions.ts. */
const PERMANENT_BAN = "876000h";

async function activeBranchIds(): Promise<string[]> {
  return (await getBranchContext()).branches.map((branch) => branch.id);
}

/**
 * Adds a staff member with a temporary password, shown to the manager once
 * to hand over (never stored, changed from Account after signing in). No
 * email is involved: the project has no mail service of its own, and
 * Supabase's built-in one doesn't deliver to clinics' addresses. clinic_id
 * always comes from the caller's session, never from the form.
 */
export async function createStaffMember(formData: FormData): Promise<StaffActionState> {
  const authz = await ensurePermission(PERMISSIONS.SETTINGS_MANAGE);
  if (!authz.ok) return { error: await tr(authz.error) };
  const staff = authz.staff;
  if (!staff.clinic_id) return { error: await tr("Your account isn't assigned to a clinic yet.") };
  if (isDemoClinic(staff.clinic_id)) return { error: await tr("This isn't available in the demo clinic.") };

  const parsed = staffCreateFormSchema.safeParse(staffCreateFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }
  const values = parsed.data;

  if (!isStaffAssignableRole(values.role)) {
    return { error: await tr("Choose a valid role."), fieldErrors: { role: await tr("Choose a valid role") } };
  }

  const branch = decideStaffBranch(values.role, values.branch_id, await activeBranchIds());
  if (!branch.ok) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: { branch_id: await tr("Choose a branch") } };
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    console.error("createStaffMember: admin client unavailable", error);
    return { error: await tr("Staff accounts aren't configured in this environment yet. Contact your administrator.") };
  }

  const temporaryPassword = generateTemporaryPassword();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: values.email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: { full_name: values.full_name },
  });

  if (createError || !created?.user) {
    if (isDuplicateAuthError(createError)) {
      return { error: await tr("This email is already in use."), fieldErrors: { email: await tr("Already in use") } };
    }
    console.error("createStaffMember: account creation failed", createError);
    return { error: await tr("Couldn't add the staff member. Please try again.") };
  }

  const staffId = created.user.id;
  const supabase = await createClient();

  const { error: staffError } = await supabase.from("staff_profiles").insert({
    id: staffId,
    clinic_id: staff.clinic_id,
    full_name: values.full_name,
    role: values.role,
    phone: values.phone ?? null,
    branch_id: branch.branchId,
  });

  if (staffError) {
    console.error("createStaffMember: staff_profiles insert failed", staffError);
    await admin.auth.admin.deleteUser(staffId);
    return { error: await tr("Couldn't add the staff member. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "staff.invited",
    entityType: "staff",
    entityId: staffId,
    changes: { role: values.role, branch_id: branch.branchId },
  });

  // Best-effort, informational only. The email and password are never in it.
  const recipientStaffIds = await getStaffIdsWithPermission(supabase, staff.clinic_id, PERMISSIONS.SETTINGS_MANAGE);
  await createNotification(
    supabase,
    buildStaffInvitedNotification({
      clinicId: staff.clinic_id,
      staffId,
      fullName: values.full_name,
      role: values.role,
      createdBy: staff.id,
      recipientStaffIds,
    }),
  );

  revalidatePath(STAFF_PATH);
  return { success: true, staffId, temporaryPassword };
}

/**
 * Activate/deactivate a staff member's roster status, mirroring
 * setDoctorActive() — except reactivating here also lifts the ban. Staff
 * (unlike Doctors) has no separate "enable access" step: an invited
 * account's only access gate is is_active/ban together, so reactivating a
 * mistakenly-deactivated staff member should let them sign in again right
 * away rather than leaving them stuck banned with no UI to unban them.
 *
 * Every read/write here is scoped to `.eq("clinic_id", staff.clinic_id)` in
 * addition to RLS — belt-and-suspenders so a staffId from another clinic
 * (or a doctor/super_admin row, which this action must never touch) simply
 * doesn't match, rather than relying solely on Postgres silently filtering
 * the row out.
 */
export async function setStaffActive(staffId: string, isActive: boolean): Promise<StaffActionState> {
  const authz = await ensurePermission(PERMISSIONS.SETTINGS_MANAGE);
  if (!authz.ok) return { error: await tr(authz.error) };
  const staff = authz.staff;
  if (!staff.clinic_id) return { error: await tr("Your account isn't assigned to a clinic yet.") };

  if (staffId === staff.id) {
    return { error: await tr("You can't change your own access here.") };
  }

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("staff_profiles")
    .select("id, role")
    .eq("id", staffId)
    .eq("clinic_id", staff.clinic_id)
    .maybeSingle();

  if (!target) {
    return { error: await tr("Staff member not found.") };
  }
  if (!isStaffAssignableRole(target.role)) {
    return { error: await tr("This account is managed from a different screen.") };
  }

  const { error } = await supabase
    .from("staff_profiles")
    .update({ is_active: isActive })
    .eq("id", staffId)
    .eq("clinic_id", staff.clinic_id);

  if (error) {
    console.error("setStaffActive: update failed", error);
    return { error: await tr("Couldn't update the staff member. Please try again.") };
  }

  try {
    const admin = createAdminClient();
    await admin.auth.admin.updateUserById(staffId, { ban_duration: isActive ? "none" : PERMANENT_BAN });
  } catch (accessError) {
    console.error("setStaffActive: updating account access failed", accessError);
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: isActive ? "staff.reactivated" : "staff.deactivated",
    entityType: "staff",
    entityId: staffId,
  });

  revalidatePath(STAFF_PATH);
  return { success: true, staffId };
}

/**
 * Reassigns a staff member's role among the same clinic-manageable set
 * createStaffMember() already allows (admin/assistant/reception/
 * accounting) — never doctor or super_admin, so this action can never
 * become a path into either the doctor-specific flow or the platform
 * role. Mirrors setStaffActive()'s exact guard shape: self-modification is
 * blocked outright (an admin cannot change their own role here, which is
 * both "prevent self-escalation" and, just as importantly, "prevent an
 * admin from locking themselves out of admin by mistake"), the target is
 * re-fetched scoped to the caller's own clinic_id before any write (belt-
 * and-suspenders on top of RLS), and only a row already holding one of the
 * assignable roles can be retargeted — a doctor or super_admin row is
 * never reachable through this action, regardless of what id is passed.
 */
export async function changeStaffRole(staffId: string, newRole: string): Promise<StaffActionState> {
  const authz = await ensurePermission(PERMISSIONS.SETTINGS_MANAGE);
  if (!authz.ok) return { error: await tr(authz.error) };
  const staff = authz.staff;
  if (!staff.clinic_id) return { error: await tr("Your account isn't assigned to a clinic yet.") };

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("staff_profiles")
    .select("id, role")
    .eq("id", staffId)
    .eq("clinic_id", staff.clinic_id)
    .maybeSingle();

  if (!target) {
    return { error: await tr("Staff member not found.") };
  }

  const decision = decideStaffRoleReassignment({
    actorId: staff.id,
    targetId: staffId,
    targetRole: target.role,
    newRole,
  });

  if (!decision.allowed || !isStaffAssignableRole(newRole)) {
    if (decision.allowed === false && decision.reason === "self") return { error: await tr("You can't change your own role.") };
    if (decision.allowed === false && decision.reason === "target_not_assignable") {
      return { error: await tr("This account is managed from a different screen.") };
    }
    return { error: await tr("Choose a valid role.") };
  }

  if (target.role === newRole) {
    return { success: true, staffId };
  }

  // An admin always has every branch (the database insists). Someone who stops
  // being one goes to the main branch, not to "every branch", until the
  // manager chooses otherwise.
  const branchUpdate =
    newRole === "admin"
      ? { branch_id: null }
      : target.role === "admin"
        ? { branch_id: (await getBranchContext()).branches.find((branch) => branch.isDefault)?.id ?? null }
        : {};

  const { error } = await supabase
    .from("staff_profiles")
    .update({ ...buildStaffRoleUpdate(newRole), ...branchUpdate })
    .eq("id", staffId)
    .eq("clinic_id", staff.clinic_id);

  if (error) {
    console.error("changeStaffRole: update failed", error);
    return { error: await tr("Couldn't update this staff member's role. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "staff.role_changed",
    entityType: "staff",
    entityId: staffId,
    changes: { from: target.role, to: newRole },
  });

  revalidatePath(STAFF_PATH);
  return { success: true, staffId };
}

/**
 * Moves a staff member or doctor to a branch, or to every branch ("all").
 * The database reads the branch on every request, so it applies at once.
 * Admins have every branch and are never tied to one.
 */
export async function changeStaffBranch(staffId: string, branch: string): Promise<StaffActionState> {
  const authz = await ensurePermission(PERMISSIONS.SETTINGS_MANAGE);
  if (!authz.ok) return { error: await tr(authz.error) };
  const staff = authz.staff;
  if (!staff.clinic_id) return { error: await tr("Your account isn't assigned to a clinic yet.") };

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("staff_profiles")
    .select("id, role, branch_id")
    .eq("id", staffId)
    .eq("clinic_id", staff.clinic_id)
    .maybeSingle();
  if (!target) return { error: await tr("Staff member not found.") };
  if (target.role === "admin" || target.role === "super_admin") {
    return { error: await tr("Admins always see every branch.") };
  }

  const decision = decideStaffBranch(target.role, branch, await activeBranchIds());
  if (!decision.ok) return { error: await tr("Choose a branch") };

  const { error } = await supabase
    .from("staff_profiles")
    .update({ branch_id: decision.branchId })
    .eq("id", staffId)
    .eq("clinic_id", staff.clinic_id);
  if (error) {
    console.error("changeStaffBranch: update failed", error);
    return { error: await tr("Couldn't update the staff member. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "staff.branch_changed",
    entityType: "staff",
    entityId: staffId,
    changes: { from: target.branch_id, to: decision.branchId },
  });

  revalidatePath(STAFF_PATH);
  return { success: true, staffId };
}

/**
 * New temporary password for a staff member who lost theirs or never signed
 * in. The target is looked up in the caller's own clinic first: the Admin
 * API ignores row-level security.
 */
export async function resetStaffPassword(staffId: string): Promise<StaffActionState> {
  const authz = await ensurePermission(PERMISSIONS.SETTINGS_MANAGE);
  if (!authz.ok) return { error: await tr(authz.error) };
  const staff = authz.staff;
  if (!staff.clinic_id) return { error: await tr("Your account isn't assigned to a clinic yet.") };
  if (isDemoClinic(staff.clinic_id)) return { error: await tr("This isn't available in the demo clinic.") };
  if (staffId === staff.id) return { error: await tr("You can't change your own access here.") };

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("staff_profiles")
    .select("id, role, is_active")
    .eq("id", staffId)
    .eq("clinic_id", staff.clinic_id)
    .maybeSingle();

  if (!target) return { error: await tr("Staff member not found.") };
  if (!isStaffAssignableRole(target.role)) return { error: await tr("This account is managed from a different screen.") };
  if (!target.is_active) return { error: await tr("Reactivate this staff member first.") };

  const temporaryPassword = generateTemporaryPassword();
  try {
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.updateUserById(staffId, { password: temporaryPassword });
    if (error) throw error;
  } catch (error) {
    console.error("resetStaffPassword failed", error);
    return { error: await tr("Couldn't reset the password. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "staff.password_reset",
    entityType: "staff",
    entityId: staffId,
  });

  revalidatePath(STAFF_PATH);
  return { success: true, staffId, temporaryPassword };
}
