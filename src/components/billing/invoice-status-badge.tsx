import { Badge } from "@/components/ui/badge";
import { type InvoiceStatus } from "@/types/domain";
import { EnumLabel } from "@/components/enum-label";

const STATUS_BADGE_VARIANT: Record<InvoiceStatus, "default" | "secondary" | "outline" | "destructive" | "success" | "warning"> = {
  draft: "outline",
  unpaid: "destructive",
  partially_paid: "warning",
  paid: "success",
  cancelled: "destructive",
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return <Badge variant={STATUS_BADGE_VARIANT[status]}><EnumLabel kind="invoiceStatus" value={status} /></Badge>;
}
