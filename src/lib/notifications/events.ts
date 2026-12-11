/**
 * Pure notification-event payload builders (Batch 6) — kept out of
 * service.ts (which has `import "server-only"` for its real RPC call) and
 * out of each module's own actions.ts, so "what does this notification say,
 * and should it fire at all" is unit-testable against hand-built fixtures,
 * the same calculations.ts/actions.ts split every other module in this
 * codebase already uses.
 */

import type { CreateNotificationInput } from "@/lib/notifications/service";
import { buildInstallmentOverdueEventKey } from "@/lib/billing/installments";
import { NOTIFICATION_TEMPLATES as T, fillTemplate } from "@/lib/notifications/templates";
import { buildAppointmentReminderEventKey, type AppointmentReminderWindow } from "@/lib/appointments/reminders";

export interface RecallNotificationInput {
  clinicId: string;
  recallId: string;
  procedureName: string;
  dueDate: string;
  createdBy: string;
  recipientStaffIds: string[];
}

/** Builds the "a recall was auto-created" notification payload — entity_id/action_url point at the recall itself so a recipient can act on it directly from the notification. */
export function buildRecallCreatedNotification(input: RecallNotificationInput): CreateNotificationInput {
  return {
    clinicId: input.clinicId,
    source: "recalls.auto_created",
    type: "info",
    priority: "normal",
    title: T["recalls.auto_created"].title,
    body: fillTemplate(T["recalls.auto_created"].body, { procedureName: input.procedureName, dueDate: input.dueDate }),
    entityType: "recall",
    entityId: input.recallId,
    actionUrl: "/recalls",
    actionLabel: T["recalls.auto_created"].actionLabel,
    createdBy: input.createdBy,
    recipientStaffIds: input.recipientStaffIds,
  };
}

/**
 * Whether an automatic-recall notification should fire at all — only when
 * the recall insert genuinely created a new row (a truthy id was returned).
 * A conflict — recalls_treatment_record_id_unique already satisfied by an
 * earlier attempt for this same treatment record — means "do nothing," not
 * "notify again." This is the one decision point that makes notification
 * firing exactly as idempotent as the recall insert itself: the caller
 * never needs a second dedup mechanism.
 */
export function shouldNotifyForAutoRecall(insertedRecallId: string | null | undefined): boolean {
  return !!insertedRecallId;
}

export interface StaffInvitedNotificationInput {
  clinicId: string;
  staffId: string;
  fullName: string;
  role: string;
  createdBy: string;
  recipientStaffIds: string[];
}

/**
 * Builds the "a staff member was invited" notification — deliberately
 * carries only full_name/role/staffId, never the invite email, link, or any
 * token/secret: this is an internal event notice, not a substitute for (or
 * a leak of) the actual Supabase Auth invite email.
 */
export function buildStaffInvitedNotification(input: StaffInvitedNotificationInput): CreateNotificationInput {
  return {
    clinicId: input.clinicId,
    source: "staff.invited",
    type: "info",
    priority: "low",
    title: T["staff.invited"].title,
    body: fillTemplate(T["staff.invited"].body, { fullName: input.fullName, role: input.role }),
    entityType: "staff",
    entityId: input.staffId,
    actionUrl: "/settings/staff",
    actionLabel: T["staff.invited"].actionLabel,
    createdBy: input.createdBy,
    recipientStaffIds: input.recipientStaffIds,
  };
}

export interface AppointmentReminderNotificationInput {
  clinicId: string;
  appointmentId: string;
  window: AppointmentReminderWindow;
  patientName: string;
  scheduledStartLabel: string;
  recipientStaffIds: string[];
}

/**
 * Builds the "an appointment is coming up" reminder notification (Batch
 * 8). `eventKey` is always set — this event type is only ever created from
 * a scheduler job that can run repeatedly for the same tick or retry, so
 * it always needs the database-enforced dedup guarantee
 * (notifications.event_key, 0040_notification_event_key.sql), unlike
 * Batch 6's naturally one-shot events above. Staff-facing only: the
 * patient's own name is safe here (this is an internal clinic
 * notification, not anything sent to the patient), but no phone number or
 * clinical detail is included — only what's needed to identify which
 * appointment this is about.
 */
export function buildAppointmentReminderNotification(
  input: AppointmentReminderNotificationInput,
): CreateNotificationInput {
  return {
    clinicId: input.clinicId,
    source: "appointments.reminder",
    type: "info",
    priority: "normal",
    title: T["appointments.reminder"].title,
    body: fillTemplate(T["appointments.reminder"].body, { patientName: input.patientName, scheduledStartLabel: input.scheduledStartLabel }),
    entityType: "appointment",
    entityId: input.appointmentId,
    actionUrl: "/appointments",
    actionLabel: T["appointments.reminder"].actionLabel,
    recipientStaffIds: input.recipientStaffIds,
    eventKey: buildAppointmentReminderEventKey(input.appointmentId, input.window),
  };
}

export interface LowStockNotificationInput {
  clinicId: string;
  productId: string;
  productName: string;
  stockLevel: number;
  reorderThreshold: number;
  recipientStaffIds: string[];
}

/**
 * Builds the "product is at or below its reorder threshold" notification.
 * No event_key here — deliberately different from the reminder above:
 * duplicate suppression for this event is handled by the edge-triggered
 * inventory_low_stock_alerts state table (see inventory/low-stock.ts),
 * not a point-in-time event key, since the same underlying condition can
 * legitimately still be true on the next scheduler run without that being
 * a new "event."
 */
export function buildLowStockNotification(input: LowStockNotificationInput): CreateNotificationInput {
  return {
    clinicId: input.clinicId,
    source: "inventory.low_stock",
    type: "warning",
    priority: "normal",
    title: T["inventory.low_stock"].title,
    body: fillTemplate(T["inventory.low_stock"].body, {
      productName: input.productName,
      stockLevel: input.stockLevel,
      reorderThreshold: input.reorderThreshold,
    }),
    entityType: "inventory_product",
    entityId: input.productId,
    actionUrl: "/inventory/products",
    actionLabel: T["inventory.low_stock"].actionLabel,
    recipientStaffIds: input.recipientStaffIds,
  };
}

export interface InstallmentOverdueNotificationInput {
  clinicId: string;
  installmentId: string;
  invoiceId: string;
  invoiceNumber: string;
  patientName: string;
  sequence: number;
  dueDate: string;
  remainingLabel: string;
  recipientStaffIds: string[];
}

/**
 * "An installment's due date has passed and it isn't fully paid." One alert
 * per installment: the event key makes a second scheduler run a no-op.
 */
export function buildInstallmentOverdueNotification(input: InstallmentOverdueNotificationInput): CreateNotificationInput {
  return {
    clinicId: input.clinicId,
    source: "billing.installment_overdue",
    type: "warning",
    priority: "high",
    title: T["billing.installment_overdue"].title,
    body: fillTemplate(T["billing.installment_overdue"].body, {
      patientName: input.patientName,
      sequence: input.sequence,
      invoiceNumber: input.invoiceNumber,
      dueDate: input.dueDate,
      remainingLabel: input.remainingLabel,
    }),
    entityType: "invoice",
    entityId: input.invoiceId,
    actionUrl: `/billing/invoices/${input.invoiceId}`,
    actionLabel: T["billing.installment_overdue"].actionLabel,
    recipientStaffIds: input.recipientStaffIds,
    eventKey: buildInstallmentOverdueEventKey(input.installmentId),
  };
}
