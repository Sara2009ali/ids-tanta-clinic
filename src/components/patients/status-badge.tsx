import { Badge } from "@/components/ui/badge";
import { type PatientStatus } from "@/types/domain";
import { EnumLabel } from "@/components/enum-label";

const STATUS_VARIANT: Record<PatientStatus, "success" | "secondary" | "warning"> = {
  active: "success",
  inactive: "secondary",
  archived: "warning",
};

export function PatientStatusBadge({ status }: { status: PatientStatus }) {
  return <Badge variant={STATUS_VARIANT[status]}><EnumLabel kind="patientStatus" value={status} /></Badge>;
}
