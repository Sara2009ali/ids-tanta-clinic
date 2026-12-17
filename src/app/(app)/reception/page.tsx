import Link from "next/link";
import { Suspense, cache } from "react";
import { typography } from "@/lib/typography";
import { PageHeader } from "@/components/layout/page-header";
import { OrnamentDivider } from "@/components/brand/ornament";
import { LiveBand } from "@/components/reception/live-band";
import { ClinicFloor } from "@/components/reception/clinic-floor";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AppointmentFormSheet } from "@/components/appointments/appointment-form-sheet";
import { QuickPatientSearch } from "@/components/appointments/quick-patient-search";
import { ReceptionSchedule } from "@/components/appointments/reception-schedule";
import { RecentActivityFeed } from "@/components/appointments/recent-activity-feed";
import {
  getDashboardCounts,
  getRecentActivity,
  getTodaysSchedule,
  listChairs,
  listVisitTypes,
} from "@/lib/appointments/queries";
import { getTreatmentRecordsForAppointments } from "@/lib/treatments/queries";
import { getInvoiceIdsByAppointmentId } from "@/lib/billing/queries";
import { listDoctors, type DoctorOption } from "@/lib/patients/queries";
import { getCurrentPermissions } from "@/lib/authz/session";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import { getLocale, getDictionary, getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";
import { currentBranchId } from "@/lib/branches/queries";

/** Today's visits, fetched once per request and shared by the floor and the schedule. */
const todaysSchedule = cache(() => getTodaysSchedule());

/** The live chair map and waiting room. Chairs are limited to the branch being viewed. */
async function ClinicFloorSection({
  chairs,
  canManageChairs,
  doctorPrefix,
}: {
  chairs: Chair[];
  canManageChairs: boolean;
  doctorPrefix: string;
}) {
  const [rows, branchId, tx] = await Promise.all([todaysSchedule(), currentBranchId(), getTx()]);
  const branchChairs = chairs.filter((chair) => !branchId || chair.branch_id === branchId);

  if (branchChairs.length === 0) {
    return (
      <EmptyState
        illustration="chair"
        title={tx("Add your chairs to see the clinic floor.")}
        action={
          canManageChairs && (
            <Button size="sm" variant="outline" render={<Link href="/appointments/chairs" />}>
              {tx("Manage chairs")}
            </Button>
          )
        }
      />
    );
  }

  return (
    <ClinicFloor
      doctorPrefix={doctorPrefix}
      chairs={branchChairs.map((chair) => ({ id: chair.id, label: chair.label }))}
      rows={rows.map((row) => ({
        id: row.id,
        scheduled_start: row.scheduled_start,
        scheduled_end: row.scheduled_end,
        status: row.status,
        patient_id: row.patient_id,
        patient_name: row.patient_name,
        doctor_name: row.doctor_name,
        chair_id: row.chair_id,
        chair_label: row.chair_label,
      }))}
    />
  );
}

function FloorSkeleton() {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-40 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}
import type { Chair, TreatmentRecord, VisitType } from "@/types/domain";
import type { Dictionary } from "@/lib/i18n/types";

/**
 * Today's Schedule (which internally has a real 2-stage dependency —
 * treatment records depend on which appointment IDs the schedule query
 * returns) and Recent Activity each get their own Suspense boundary, same
 * pattern as the Dashboard, so the header/stat cards/quick actions above
 * them can paint as soon as the lighter `getDashboardCounts()` resolves
 * instead of waiting on this page's slowest query.
 */
async function ReceptionScheduleCard({
  doctors,
  chairs,
  visitTypes,
  permissions,
  dict,
}: {
  doctors: DoctorOption[];
  chairs: Chair[];
  visitTypes: VisitType[];
  permissions: string[];
  dict: Dictionary["reception"];
}) {
  const schedule = await todaysSchedule();
  const appointmentIds = schedule.map((row) => row.id);

  // Only fetched when the viewer can actually see it — clinical data has no
  // business being queried for a role that will never be shown it, same
  // discipline the Reports hub already applies to its own permission-gated
  // KPIs.
  const canViewClinical = hasPermission(permissions, PERMISSIONS.CLINICAL_VIEW);
  const canEditBilling = hasPermission(permissions, PERMISSIONS.BILLING_EDIT);
  const [treatmentRecordsMap, invoiceIdMap] = await Promise.all([
    canViewClinical ? getTreatmentRecordsForAppointments(appointmentIds) : Promise.resolve(new Map<string, TreatmentRecord[]>()),
    // Same reasoning: the Create Invoice / View Invoice action only shows
    // for billing.edit holders, so there's no point looking this up for
    // anyone else.
    canEditBilling ? getInvoiceIdsByAppointmentId(appointmentIds) : Promise.resolve(new Map<string, string>()),
  ]);
  const treatmentRecordsByAppointmentId = Object.fromEntries(treatmentRecordsMap);
  const invoiceIdByAppointmentId = Object.fromEntries(invoiceIdMap);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{dict.todaysScheduleTitle}</CardTitle>
      </CardHeader>
      <CardContent>
        <ReceptionSchedule
          rows={schedule}
          doctors={doctors}
          chairs={chairs}
          visitTypes={visitTypes}
          treatmentRecordsByAppointmentId={treatmentRecordsByAppointmentId}
          invoiceIdByAppointmentId={invoiceIdByAppointmentId}
          permissions={permissions}
        />
      </CardContent>
    </Card>
  );
}

async function RecentActivityCard({ dict }: { dict: Dictionary["reception"] }) {
  const activity = await getRecentActivity();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{dict.recentActivityTitle}</CardTitle>
      </CardHeader>
      <CardContent>
        <RecentActivityFeed
          rows={activity}
          dict={{
            emptyTitle: dict.recentActivityEmptyTitle,
            emptyDescription: dict.recentActivityEmptyDescription,
            created: dict.activityCreated,
            justNow: dict.justNow,
            minuteAgo: dict.minuteAgo,
            minutesAgo: dict.minutesAgo,
            hourAgo: dict.hourAgo,
            hoursAgo: dict.hoursAgo,
            dayAgo: dict.dayAgo,
            daysAgo: dict.daysAgo,
          }}
        />
      </CardContent>
    </Card>
  );
}

function ReceptionCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-4 w-28" />
      </CardHeader>
      <CardContent className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </CardContent>
    </Card>
  );
}

/**
 * The primary operational screen for front-desk staff. Deliberately built
 * on top of queries/actions/components that already exist elsewhere
 * (Reception Dashboard, the booking sheet, patient search, RecentActivityFeed)
 * rather than a new data layer — see docs/Phase-3A.md's "What Phase 3B can
 * build on top of this without schema changes" section, which anticipated
 * exactly this. A top-level route (not nested under /appointments) so its
 * Sidebar entry doesn't collide with "Appointments"'s prefix-based active
 * highlighting.
 */
export default async function ReceptionWorkspacePage() {
  const [counts, doctors, chairs, visitTypes, permissions, locale] = await Promise.all([
    getDashboardCounts(),
    listDoctors(),
    listChairs(),
    listVisitTypes(),
    getCurrentPermissions(),
    getLocale(),
  ]);
  const dict = getDictionary(locale).reception;

  const canCreateAppointment = hasPermission(permissions, PERMISSIONS.APPOINTMENTS_CREATE);
  const remainingToday = Math.max(
    0,
    counts.todayTotal - counts.completedToday - counts.cancelledToday - counts.noShowToday,
  );

  const tx = await getTx();
  const today = new Date().toLocaleDateString(intlLocale(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: APP_TIMEZONE,
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={today}
        title={dict.pageTitle}
        description={dict.pageDescription}
        actions={
          <>
            <QuickPatientSearch />
            {canCreateAppointment && <AppointmentFormSheet doctors={doctors} chairs={chairs} visitTypes={visitTypes} />}
          </>
        }
      />

      <LiveBand
        liveLabel={tx("Live now")}
        metrics={[
          { label: dict.statTodayAppointments, value: counts.todayTotal },
          { label: dict.statCheckedIn, value: counts.checkedIn },
          { label: dict.statRemainingToday, value: remainingToday },
          { label: dict.statAvailableChairs, value: counts.availableChairsCount },
        ]}
      />

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className={typography.sectionTitle}>{tx("Clinic floor")}</h2>
            <p className="text-sm text-muted-foreground">{tx("Who is in which chair, and who is next.")}</p>
          </div>
        </div>
        <Suspense fallback={<FloorSkeleton />}>
          <ClinicFloorSection
            chairs={chairs}
            canManageChairs={hasPermission(permissions, PERMISSIONS.SETTINGS_MANAGE)}
            doctorPrefix={getDictionary(locale).appointments.doctorPrefix}
          />
        </Suspense>
      </section>

      <OrnamentDivider className="mx-auto max-w-md" />

      {/* Today's Schedule is the actual front-desk work happening right now —
          full width, as a timeline with the live "now" line. */}
      <Suspense fallback={<ReceptionCardSkeleton />}>
        <ReceptionScheduleCard
          doctors={doctors}
          chairs={chairs}
          visitTypes={visitTypes}
          permissions={permissions}
          dict={dict}
        />
      </Suspense>

      <Suspense fallback={<ReceptionCardSkeleton />}>
        <RecentActivityCard dict={dict} />
      </Suspense>
    </div>
  );
}
