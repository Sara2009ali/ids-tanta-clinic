import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getTx } from "@/lib/i18n/server";

const SKELETON_ROWS = 4;

export default async function CashReconciliationLoading() {
  const tx = await getTx();
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>

      <Skeleton className="h-16 w-72" />

      <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tx("Payment method")}</TableHead>
              <TableHead className="text-end">{tx("Transactions")}</TableHead>
              <TableHead className="text-end">{tx("Gross")}</TableHead>
              <TableHead className="text-end">{tx("Refunds")}</TableHead>
              <TableHead className="text-end">{tx("Net")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <Skeleton className="h-4 w-24" />
                </TableCell>
                <TableCell>
                  <Skeleton className="ms-auto h-4 w-10" />
                </TableCell>
                <TableCell>
                  <Skeleton className="ms-auto h-4 w-16" />
                </TableCell>
                <TableCell>
                  <Skeleton className="ms-auto h-4 w-16" />
                </TableCell>
                <TableCell>
                  <Skeleton className="ms-auto h-4 w-16" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
