import Link from "next/link";
import { ChevronDown, ChevronUp, ChevronsUpDown } from "lucide-react";
import { MonogramAvatar } from "@/components/brand/monogram";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PatientStatusBadge } from "@/components/patients/status-badge";
import { PatientRowActions } from "@/components/patients/patient-row-actions";
import { EnumLabel } from "@/components/enum-label";
import { formatShortDate } from "@/lib/i18n/format";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import type { DoctorOption } from "@/lib/patients/queries";
import type { PatientSearchRow } from "@/types/domain";
import { buildPatientsHref, type PatientsQueryParams } from "@/components/patients/patients-query-params";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";

type SortableColumn = "name" | "last_visit_at" | "status";

function SortableHeader({
  label,
  column,
  sortBy,
  sortDir,
  baseParams,
}: {
  label: string;
  column: SortableColumn;
  sortBy: string;
  sortDir: string;
  baseParams: PatientsQueryParams;
}) {
  const isActive = sortBy === column;
  const nextDir = isActive && sortDir === "asc" ? "desc" : "asc";
  const href = buildPatientsHref(baseParams, { sortBy: column, sortDir: nextDir, page: undefined });

  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      className={`inline-flex items-center gap-1 hover:text-foreground ${isActive ? "text-foreground" : "text-muted-foreground"}`}
    >
      {label}
      {isActive ? (
        sortDir === "asc" ? (
          <ChevronUp className="size-3.5" />
        ) : (
          <ChevronDown className="size-3.5" />
        )
      ) : (
        <ChevronsUpDown className="size-3.5 text-muted-foreground/50" />
      )}
    </Link>
  );
}

export function PatientsTable({
  rows,
  doctors,
  hasFilters,
  sortBy,
  sortDir,
  baseParams,
  permissions,
  t,
  addPatientLabel,
  locale,
}: {
  rows: PatientSearchRow[];
  doctors: DoctorOption[];
  hasFilters: boolean;
  sortBy: string;
  sortDir: string;
  baseParams: PatientsQueryParams;
  permissions: string[];
  t: Dictionary["patients"]["table"];
  addPatientLabel: string;
  locale: Locale;
}) {
  const canCreatePatient = hasPermission(permissions, PERMISSIONS.PATIENTS_CREATE);
  const doctorNameById = new Map(doctors.map((doctor) => [doctor.id, doctor.full_name]));

  if (rows.length === 0) {
    return (
      <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
        {hasFilters ? (
          <EmptyState
            title={t.noMatchTitle}
            description={t.noMatchDescription}
            action={
              <Link href="/patients" className="text-sm font-medium text-primary hover:underline">
                {t.clearFilters}
              </Link>
            }
          />
        ) : (
          <EmptyState
            illustration="people"
            title={t.emptyTitle}
            description={t.emptyDescription}
            action={
              canCreatePatient && (
                <Button render={<Link href="/patients/new" />} size="sm">
                  {addPatientLabel}
                </Button>
              )
            }
          />
        )}
      </div>
    );
  }

  return (
    <>
      {/* Card list — small screens, where a 7-column table would force horizontal
          scrolling and a raw browser scrollbar onto what should be a glanceable list. */}
      <ul className="space-y-2.5 md:hidden">
        {rows.map((patient) => {
          const doctorName = patient.preferred_dentist_id
            ? doctorNameById.get(patient.preferred_dentist_id)
            : undefined;

          return (
            <li key={patient.id}>
              <Link
                href={`/patients/${patient.id}`}
                className="flex items-center gap-3 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10 shadow-elevation-low transition-[transform,box-shadow] duration-150 active:scale-[0.99] hover:shadow-elevation-high"
              >
                <MonogramAvatar name={patient.full_name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium">{patient.full_name}</p>
                    <PatientStatusBadge status={patient.status} />
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {patient.patient_number}
                    {patient.phone && (
                      <>
                        {" · "}
                        <span dir="ltr">{patient.phone}</span>
                      </>
                    )}
                    {doctorName ? ` · ${t.doctorPrefix} ${doctorName}` : ""}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="royal-rise hidden overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border md:block">
        <Table>
        <TableHeader className="bg-muted/40 [&_tr]:border-b-gold/25">
          <TableRow>
            <TableHead>
              <SortableHeader
                label={t.colPatient}
                column="name"
                sortBy={sortBy}
                sortDir={sortDir}
                baseParams={baseParams}
              />
            </TableHead>
            <TableHead>{t.colPhone}</TableHead>
            <TableHead>{t.colGender}</TableHead>
            <TableHead>{t.colDoctor}</TableHead>
            <TableHead>
              <SortableHeader
                label={t.colLastVisit}
                column="last_visit_at"
                sortBy={sortBy}
                sortDir={sortDir}
                baseParams={baseParams}
              />
            </TableHead>
            <TableHead>
              <SortableHeader
                label={t.colStatus}
                column="status"
                sortBy={sortBy}
                sortDir={sortDir}
                baseParams={baseParams}
              />
            </TableHead>
            <TableHead className="w-10">
              <span className="sr-only">{t.actions}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((patient) => {
            const doctorName = patient.preferred_dentist_id
              ? doctorNameById.get(patient.preferred_dentist_id)
              : undefined;

            return (
              <TableRow key={patient.id} className="group/row">
                <TableCell className="p-0">
                  <Link
                    href={`/patients/${patient.id}`}
                    className="flex items-center gap-3 px-3 py-2.5"
                  >
                    <MonogramAvatar name={patient.full_name} className="transition-transform duration-200 group-hover/row:scale-110" />
                    <div className="min-w-0">
                      <div className="truncate font-medium">{patient.full_name}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {patient.patient_number}
                      </div>
                    </div>
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {patient.phone ? <span dir="ltr">{patient.phone}</span> : "—"}
                </TableCell>
                <TableCell className="text-muted-foreground">{patient.gender ? <EnumLabel kind="gender" value={patient.gender} /> : "—"}</TableCell>
                <TableCell className="text-muted-foreground">{doctorName ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">
                  {formatShortDate(patient.last_visit_at, locale)}
                </TableCell>
                <TableCell>
                  <PatientStatusBadge status={patient.status} />
                </TableCell>
                <TableCell>
                  <PatientRowActions
                    patientId={patient.id}
                    status={patient.status}
                    patientName={patient.full_name}
                    permissions={permissions}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
        </Table>
      </div>
    </>
  );
}
