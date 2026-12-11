"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useEnumLabels } from "@/components/enum-label";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, CalendarClock, CircleCheck, Loader2, MapPin, Pencil, Stethoscope, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/billing/format";
import { changeTreatmentPlanItemStatus } from "@/lib/treatment-plans/actions";
import { isAppointmentTreatmentEligible } from "@/lib/treatment-plans/calculations";
import { TreatmentPlanItemPriorityBadge, TreatmentPlanItemStatusBadge } from "@/components/treatment-plans/treatment-plan-item-badges";
import { type TreatmentPlanItemStatus } from "@/types/domain";
import { cn } from "@/lib/utils";
import type { TreatmentPlanItemWithContext } from "@/lib/treatment-plans/queries";
import { useTx } from "@/components/locale-provider";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";

function formatDateTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(intlLocale(locale), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale), { month: "short", day: "numeric", year: "numeric" });
}

/**
 * One proposed procedure. Deliberately a card, not a dense spreadsheet row —
 * visual priority follows the approved mental model: procedure + priority,
 * then tooth/site + clinical note as one scannable caption, then status
 * paired with its scheduling/performed state as a badge cluster, then price
 * de-emphasized at the bottom (it matters, but it's not what a dentist scans
 * for first while reviewing what a patient needs).
 */
export function TreatmentPlanItemRow({
  item,
  canEdit,
  canEditDefinition,
  canChangeStatus,
  canReorder,
  canDelete,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
  onRecordTreatment,
  canMoveUp,
  canMoveDown,
}: {
  item: TreatmentPlanItemWithContext;
  canEdit: boolean;
  /** True only while the plan is still draft — the item's definition (procedure, price, quantity, tooth, etc.) becomes a historical record once proposed. Distinct from canEdit: Record Treatment/reorder/delete keep their own gates below, since performing treatment and tracking status both legitimately happen on an active plan. */
  canEditDefinition: boolean;
  /** False once the plan itself is completed/abandoned — status becomes a historical fact, not something to casually re-toggle. */
  canChangeStatus: boolean;
  /** True only while the plan is still draft — reordering is a "building the plan" activity, not a "tracking it" one. */
  canReorder: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRecordTreatment: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const tx = useTx();
  const router = useRouter();
  const enumLabelMaps = useEnumLabels();
  const [pending, startTransition] = useTransition();

  const isPerformed = item.performed.length > 0;
  const latestPerformed = isPerformed
    ? item.performed.reduce((latest, p) => (p.performedAt > latest.performedAt ? p : latest))
    : null;
  const isUrgent = item.priority === "urgent";
  // Same rule TreatmentRecordForm/AppointmentEditSheet already gate on
  // ("only makes sense once the patient has actually been seen"), reused
  // from this second entry point rather than invented fresh.
  const isAppointmentEligible = isAppointmentTreatmentEligible(item.appointmentStatus);
  const canRecordTreatment = canEdit && !!item.appointment_id && isAppointmentEligible;

  const caption = [item.tooth_reference, item.notes].filter(Boolean).join(" · ");

  function handleStatusChange(status: string | null) {
    if (!status) return;
    startTransition(async () => {
      const result = await changeTreatmentPlanItemStatus(item.id, status);
      if (result.error) {
        toast.error(result.error);
      } else {
        router.refresh();
      }
    });
  }

  return (
    <div
      className={cn(
        "space-y-2.5 rounded-xl border border-border p-4",
        isUrgent && "border-l-2 border-l-destructive",
      )}
    >
      <div className="flex flex-wrap items-baseline gap-1.5">
        {isUrgent && <TreatmentPlanItemPriorityBadge priority="urgent" />}
        {item.priority === "high" && <TreatmentPlanItemPriorityBadge priority="high" />}
        <p className="font-medium">{item.procedure_name}</p>
        {item.tooth_id != null && (
          <Badge variant="secondary">
            <MapPin className="size-3" />
            {tx("Tooth")}{" "}{item.tooth_id}
          </Badge>
        )}
      </div>

      {caption && <p className="line-clamp-2 text-sm text-muted-foreground">{caption}</p>}

      <div className="flex flex-wrap items-center gap-1.5">
        {canChangeStatus ? (
          <Select items={enumLabelMaps.treatmentPlanItemStatus} value={item.status} onValueChange={handleStatusChange}>
            <SelectTrigger size="sm" disabled={pending} aria-label={tx("Status for {procedurename}", { procedurename: item.procedure_name })}>
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : <SelectValue />}
            </SelectTrigger>
            <SelectContent>
              {(Object.entries(enumLabelMaps.treatmentPlanItemStatus) as [TreatmentPlanItemStatus, string][]).map(
                ([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        ) : (
          <TreatmentPlanItemStatusBadge status={item.status as TreatmentPlanItemStatus} />
        )}

        {item.appointmentScheduledStart && (
          <Badge variant="outline">
            <CalendarClock className="size-3" />
            {formatDateTime(item.appointmentScheduledStart, tx.locale)}
          </Badge>
        )}

        {isPerformed && latestPerformed && (
          <Badge variant="success">
            <CircleCheck className="size-3" />
            {tx("Performed")}{" "}{formatDate(latestPerformed.performedAt, tx.locale)}
            {item.performed.length > 1 && ` (${item.performed.length}×)`}
          </Badge>
        )}
      </div>

      {canEdit && !item.appointment_id && (
        <p className="text-xs text-muted-foreground">{tx("Link an appointment to this procedure to record treatment.")}</p>
      )}

      {canEdit && item.appointment_id && !isAppointmentEligible && (
        <p className="text-xs text-muted-foreground">
          {tx("Record Treatment unlocks once the linked appointment is checked in")}
          {item.appointmentStatus && tx(" — it's currently {status}", { status: enumLabelMaps.appointmentStatus[item.appointmentStatus] })}.
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        {tx("Estimated")}{" "}{formatCurrency(Number(item.estimated_price))}
        {Number(item.quantity) !== 1 && ` × ${Number(item.quantity)}`}
      </p>

      {canEdit && (canRecordTreatment || canReorder || canEditDefinition || canDelete) && (
        <div className="flex flex-wrap items-center justify-between gap-1 border-t border-border pt-2">
          {canRecordTreatment ? (
            <Button variant="outline" size="sm" onClick={onRecordTreatment}>
              <Stethoscope className="size-3.5" />
              {tx("Record Treatment")}
            </Button>
          ) : (
            <span />
          )}

          <div className="flex flex-wrap items-center gap-1">
            {canReorder && (
              <>
                <Button variant="ghost" size="icon-sm" disabled={!canMoveUp} onClick={onMoveUp} aria-label={tx("Move up")}>
                  <ArrowUp className="size-3.5" />
                </Button>
                <Button variant="ghost" size="icon-sm" disabled={!canMoveDown} onClick={onMoveDown} aria-label={tx("Move down")}>
                  <ArrowDown className="size-3.5" />
                </Button>
              </>
            )}
            {canEditDefinition && (
              <Button variant="ghost" size="sm" onClick={onEdit}>
                <Pencil className="size-3.5" />
                {tx("Edit")}
              </Button>
            )}
            {canDelete && (
              <Button
                variant="ghost"
                size="sm"
                className="hover:text-destructive"
                onClick={onDelete}
                aria-label={tx("Remove {procedurename}", { procedurename: item.procedure_name })}
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
