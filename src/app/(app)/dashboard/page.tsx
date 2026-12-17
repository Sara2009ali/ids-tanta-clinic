import Link from "next/link";
import { Suspense, cache } from "react";
import { CalendarDays, UserPlus, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { daysAgoIso } from "@/lib/utils";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { AppointmentFormSheet } from "@/components/appointments/appointment-form-sheet";
import { TodaysSchedule } from "@/components/appointments/todays-schedule";
import { RecentActivityFeed } from "@/components/appointments/recent-activity-feed";
import {
  getDashboardCounts,
  getRecentActivity,
  getTodaysSchedule,
  listChairs,
  listVisitTypes,
} from "@/lib/appointments/queries";
import { listDoctors } from "@/lib/patients/queries";
import { getCurrentPermissions } from "@/lib/authz/session";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import { typography } from "@/lib/typography";
import { cn } from "@/lib/utils";
import { getLocale, getDictionary, getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import { requireStaff } from "@/lib/auth/session";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";
import { dayPart, pickNextPatient } from "@/lib/dashboard/next-patient";
import { NextPatientCard } from "@/components/dashboard/next-patient-card";
import { TodayRing } from "@/components/dashboard/today-ring";
import { KhatamStar } from "@/components/brand/ornament";

/** One query for today's visits, shared by the next-patient card and the schedule. */
const todaysSchedule = cache(() => getTodaysSchedule());

async function NextPatientSection({ inTreatment }: { inTreatment: number }) {
  const rows = await todaysSchedule();
  return <NextPatientCard row={pickNextPatient(rows)} inTreatment={inTreatment} />;
}
import type { Dictionary } from "@/lib/i18n/types";

/**
 * Today's Schedule and Recent Activity each get their own Suspense
 * boundary (mirroring the one precedent for this in the codebase,
 * Topbar's NotificationBellServer) so the hero stat, quick actions, and
 * page header — everything above the fold that doesn't need these two
 * queries — can paint as soon as the lighter dashboard-counts query
 * resolves, instead of every card waiting on whichever of the 9 original
 * parallel queries happens to be slowest.
 */
async function TodaysScheduleCard({ t, a }: { t: Dictionary["dashboard"]; a: Dictionary["appointments"] }) {
  const schedule = await todaysSchedule();
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">{t.todaysScheduleTitle}</CardTitle>
        {schedule.length > 0 && (
          <span className="text-sm text-muted-foreground">
            {schedule.length === 1
              ? t.appointmentCountOne
              : t.appointmentCountOther.replace("{count}", String(schedule.length))}
          </span>
        )}
      </CardHeader>
      <CardContent>
        <TodaysSchedule
          uiLocale={await getLocale()}
          rows={schedule}
          nowMarker
          emptyMessage={a.noAppointmentsDay}
          doctorPrefix={a.doctorPrefix}
          emergencyLabel={a.emergencyBadge}
          urgentLabel={a.urgentBadge}
          highPriorityLabel={a.highPriorityBadge}
        />
      </CardContent>
    </Card>
  );
}

async function RecentActivityCard({ t, r }: { t: Dictionary["dashboard"]; r: Dictionary["reception"] }) {
  const activity = await getRecentActivity();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t.recentActivityTitle}</CardTitle>
      </CardHeader>
      <CardContent>
        <RecentActivityFeed
          rows={activity}
          dict={{
            emptyTitle: r.recentActivityEmptyTitle,
            emptyDescription: r.recentActivityEmptyDescription,
            created: r.activityCreated,
            justNow: r.justNow,
            minuteAgo: r.minuteAgo,
            minutesAgo: r.minutesAgo,
            hourAgo: r.hourAgo,
            hoursAgo: r.hoursAgo,
            dayAgo: r.dayAgo,
            daysAgo: r.daysAgo,
          }}
        />
      </CardContent>
    </Card>
  );
}

function DashboardCardSkeleton() {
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

const TODAY_STATUS_BREAKDOWN: {
  key: "waiting" | "inTreatment" | "completedToday" | "cancelledToday" | "noShowToday";
  label: "waiting" | "inTreatment" | "completed" | "cancelled" | "noShow";
  dot: string;
}[] = [
  { key: "waiting", label: "waiting", dot: "bg-gold" },
  { key: "inTreatment", label: "inTreatment", dot: "bg-primary" },
  { key: "completedToday", label: "completed", dot: "bg-success" },
  { key: "cancelledToday", label: "cancelled", dot: "bg-destructive/60" },
  { key: "noShowToday", label: "noShow", dot: "bg-destructive/60" },
];

export default async function DashboardPage() {
  const supabase = await createClient();
  const locale = await getLocale();
  const dictionary = getDictionary(locale);
  const t = dictionary.dashboard;
  const sevenDaysAgo = daysAgoIso(7);

  const [
    tx,
    staff,
    { count: totalPatients },
    { count: newPatientsThisWeek },
    counts,
    doctors,
    chairs,
    visitTypes,
    permissions,
  ] = await Promise.all([
    getTx(),
    requireStaff(),
    supabase.from("patients").select("*", { count: "exact", head: true }).eq("status", "active"),
    supabase
      .from("patients")
      .select("*", { count: "exact", head: true })
      .gte("created_at", sevenDaysAgo),
    getDashboardCounts(),
    listDoctors(),
    listChairs(),
    listVisitTypes(),
    getCurrentPermissions(),
  ]);

  const canCreateAppointment = hasPermission(permissions, PERMISSIONS.APPOINTMENTS_CREATE);
  const canCreatePatient = hasPermission(permissions, PERMISSIONS.PATIENTS_CREATE);

  const now = new Date();
  const hour = Number(now.toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone: APP_TIMEZONE }));
  const firstName = staff.full_name.trim().split(/\s+/)[0] ?? "";
  const greeting = {
    morning: tx("Good morning, {name}", { name: firstName }),
    afternoon: tx("Good afternoon, {name}", { name: firstName }),
    evening: tx("Good evening, {name}", { name: firstName }),
  }[dayPart(hour)];
  const today = now.toLocaleDateString(intlLocale(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: APP_TIMEZONE,
  });

  return (
    <div className="space-y-8">
      <div className="royal-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-sm text-gold-text">
            <KhatamStar className="size-3.5" />
            {today}
          </p>
          <h1 className={cn(typography.pageTitle, "text-4xl")}>{greeting}</h1>
          <p className="text-sm text-muted-foreground">
            {counts.todayTotal === 0
              ? tx("No visits booked today yet.")
              : counts.todayTotal === 1
                ? tx("One visit today.")
                : tx("{count} visits today.", { count: counts.todayTotal })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canCreatePatient && (
            <Button variant="outline" render={<Link href="/patients/new" />}>
              <UserPlus className="size-4" />
              {t.newPatient}
            </Button>
          )}
          {canCreateAppointment && <AppointmentFormSheet doctors={doctors} chairs={chairs} visitTypes={visitTypes} />}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="royal-rise lg:col-span-2" style={{ animationDelay: "80ms" }}>
          <Suspense fallback={<Skeleton className="h-full min-h-56 w-full rounded-2xl" />}>
            <NextPatientSection inTreatment={counts.inTreatment} />
          </Suspense>
        </div>
        <div className="royal-rise" style={{ animationDelay: "160ms" }}>
          <TodayRing
            title={t.todaysAppointments}
            total={counts.todayTotal}
            done={counts.completedToday}
            doneLabel={tx("{done} done", { done: counts.completedToday })}
            segments={TODAY_STATUS_BREAKDOWN.map(({ key, label, dot }) => ({ label: t[label], value: counts[key], dot }))}
          />
        </div>
      </div>

      <div className="royal-rise" style={{ animationDelay: "240ms" }}>
        <Suspense fallback={<DashboardCardSkeleton />}>
          <TodaysScheduleCard t={t} a={dictionary.appointments} />
        </Suspense>
      </div>

      <div className="royal-rise grid gap-4 lg:grid-cols-3" style={{ animationDelay: "320ms" }}>
        <div className="space-y-4">
          <StatCard
            label={t.activePatients}
            value={totalPatients ?? 0}
            icon={Users}
            highlight="gold"
            hint={t.activePatientsHint
              .replace("{week}", String(newPatientsThisWeek ?? 0))
              .replace("{today}", String(counts.newPatientsToday))}
          />
          <Card className="gap-1 p-3">
            <Button variant="ghost" className="w-full justify-between" render={<Link href="/appointments" />}>
              <span className="flex items-center gap-2">
                <CalendarDays className="size-4 text-gold-text" />
                {t.viewCalendar}
              </span>
            </Button>
            <Button variant="ghost" className="w-full justify-between" render={<Link href="/patients" />}>
              <span className="flex items-center gap-2">
                <Users className="size-4 text-gold-text" />
                {t.patientSearch}
              </span>
            </Button>
          </Card>
        </div>
        <div className="lg:col-span-2">
          <Suspense fallback={<DashboardCardSkeleton />}>
            <RecentActivityCard t={t} r={dictionary.reception} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
