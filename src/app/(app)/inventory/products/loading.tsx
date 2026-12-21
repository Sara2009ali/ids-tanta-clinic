import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getTx } from "@/lib/i18n/server";

const SKELETON_ROWS = 6;

export default async function ProductsLoading() {
  const tx = await getTx();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-md" />
          <div className="space-y-2">
            <Skeleton className="h-9 w-28" />
            <Skeleton className="h-4 w-56" />
          </div>
        </div>
        <Skeleton className="h-9 w-32" />
      </div>

      <Skeleton className="h-8 w-full sm:w-[36rem]" />

      <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tx("Name")}</TableHead>
              <TableHead>{tx("Category")}</TableHead>
              <TableHead>{tx("Stock")}</TableHead>
              <TableHead>{tx("Supplier")}</TableHead>
              <TableHead>{tx("Status")}</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">{tx("Actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <Skeleton className="h-4 w-32" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-24" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-16" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-24" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-16" />
                </TableCell>
                <TableCell className="text-right">
                  <Skeleton className="ml-auto h-7 w-24" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
