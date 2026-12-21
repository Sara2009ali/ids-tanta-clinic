import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getTx } from "@/lib/i18n/server";

const SKELETON_ROWS = 6;

export default async function ProceduresLoading() {
  const tx = await getTx();
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-4 w-72" />
      </div>

      <div className="space-y-4 rounded-xl border border-border p-6">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-8 w-full sm:w-96" />

        <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <span className="sr-only">{tx("Color")}</span>
                </TableHead>
                <TableHead>{tx("Name")}</TableHead>
                <TableHead>{tx("Duration")}</TableHead>
                <TableHead>{tx("Clinic")}</TableHead>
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
                    <Skeleton className="size-3.5 rounded-full" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-32" />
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
                    <Skeleton className="ml-auto h-7 w-20" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
