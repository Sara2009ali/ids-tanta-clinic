import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getTx } from "@/lib/i18n/server";

const SKELETON_ROWS = 6;

export default async function RevenueReportLoading() {
  const tx = await getTx();
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-4 w-64" />
      </div>

      <Skeleton className="h-16 w-72" />

      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>

      <Skeleton className="h-8 w-48" />

      <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tx("Period")}</TableHead>
              <TableHead className="text-right">{tx("Revenue")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <Skeleton className="h-4 w-24" />
                </TableCell>
                <TableCell>
                  <Skeleton className="ml-auto h-4 w-20" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
