import { Badge } from "@/components/ui/badge";
import { type TreatmentPlanStatus } from "@/types/domain";
import { EnumLabel } from "@/components/enum-label";

const STATUS_BADGE_VARIANT: Record<TreatmentPlanStatus, "default" | "secondary" | "outline" | "destructive" | "success" | "warning"> = {
  draft: "outline",
  active: "default",
  completed: "success",
  abandoned: "destructive",
};

export function TreatmentPlanStatusBadge({ status }: { status: TreatmentPlanStatus }) {
  return <Badge variant={STATUS_BADGE_VARIANT[status]}><EnumLabel kind="treatmentPlanStatus" value={status} /></Badge>;
}
