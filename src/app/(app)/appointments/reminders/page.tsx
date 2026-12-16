import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReminderList } from "@/components/appointments/reminder-list";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { getReminderList } from "@/lib/messaging/queries";
import { localIsoDate } from "@/lib/time/local-date";
import { addDaysToDateString } from "@/lib/scheduler/timezone";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import { typography } from "@/lib/typography";

export default async function AppointmentRemindersPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  await requirePermission(PERMISSIONS.APPOINTMENTS_VIEW);
  const tx = await getTx();
  const today = localIsoDate();
  const tomorrow = addDaysToDateString(today, 1);
  const raw = (await searchParams).date;
  const param = Array.isArray(raw) ? raw[0] : raw;
  const day = param && /^\d{4}-\d{2}-\d{2}$/.test(param) && !Number.isNaN(Date.parse(param)) ? param : tomorrow;

  const rows = await getReminderList(day);
  const dayLabel = new Date(`${day}T12:00:00Z`).toLocaleDateString(intlLocale(tx.locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const href = (date: string) => `/appointments/reminders?date=${date}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={typography.pageTitle}>{tx("Appointment reminders")}</h1>
          <p className="text-sm text-muted-foreground">
            {tx("Send each patient a WhatsApp reminder from your phone or WhatsApp Web, one tap per patient.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" render={<Link href={href(addDaysToDateString(day, -1))} aria-label={tx("Previous day")} />}>
            <ChevronRight className="size-4 ltr:rotate-180" />
          </Button>
          <span className="min-w-44 text-center text-sm font-medium">{dayLabel}</span>
          <Button variant="outline" size="icon" render={<Link href={href(addDaysToDateString(day, 1))} aria-label={tx("Next day")} />}>
            <ChevronLeft className="size-4 ltr:rotate-180" />
          </Button>
          <Button variant={day === today ? "secondary" : "outline"} render={<Link href={href(today)} />}>
            {tx("Today")}
          </Button>
          <Button variant={day === tomorrow ? "secondary" : "outline"} render={<Link href={href(tomorrow)} />}>
            {tx("Tomorrow")}
          </Button>
        </div>
      </div>
      <ReminderList rows={rows} />
    </div>
  );
}
