import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getTx } from "@/lib/i18n/server";

const SKELETON_ROWS = 6;

export default async function UnresolvedCompensationLoading() {
  const tx = await getTx();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>

      <Skeleton className="h-8 w-full sm:w-48" />

      <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tx("Date")}</TableHead>
              <TableHead>{tx("Doctor")}</TableHead>
              <TableHead>{tx("Procedure")}</TableHead>
              <TableHead>{tx("Invoice")}</TableHead>
              <TableHead className="text-right">{tx("Payment Amount")}</TableHead>
              <TableHead>{tx("Age")}</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">{tx("Actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <Skeleton className="h-4 w-20" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-28" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-32" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-20" />
                </TableCell>
                <TableCell>
                  <Skeleton className="ml-auto h-4 w-16" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-16" />
                </TableCell>
                <TableCell className="text-right">
                  <Skeleton className="ml-auto h-7 w-20" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
