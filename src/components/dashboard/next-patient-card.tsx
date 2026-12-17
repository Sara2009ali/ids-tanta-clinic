import Link from "next/link";
import { ArrowUpLeft, Armchair, CalendarPlus, Clock, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TiltCard } from "@/components/motion/tilt-card";
import { EnumLabel } from "@/components/enum-label";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";
import { minutesUntil } from "@/lib/dashboard/next-patient";
import type { ScheduleRow } from "@/lib/appointments/queries";

/** The one thing reception needs at a glance: who's next, when, and where. */
export async function NextPatientCard({ row, inTreatment }: { row: ScheduleRow | null; inTreatment: number }) {
  const tx = await getTx();
  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString(intlLocale(tx.locale), { hour: "numeric", minute: "2-digit", timeZone: APP_TIMEZONE });

  let when = "";
  if (row) {
    const minutes = minutesUntil(row.scheduled_start);
    when =
      minutes <= 0
        ? tx("Now")
        : minutes < 60
          ? tx("In {minutes} min", { minutes })
          : tx("At {time}", { time: time(row.scheduled_start) });
  }

  return (
    <TiltCard className="h-full rounded-2xl">
      <div
        className="royal-sheen relative flex h-full min-h-56 flex-col justify-between gap-6 rounded-2xl p-6 text-[oklch(0.96_0.015_88)] shadow-elevation-high gold-hairline"
        style={{
          background:
            "radial-gradient(120% 90% at 100% 0%, oklch(0.42 0.085 165) 0%, transparent 55%), linear-gradient(160deg, oklch(0.33 0.075 165), oklch(0.22 0.05 168))",
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-10 -top-12 size-48 rounded-full border border-[oklch(0.8_0.11_84/0.25)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-2 -top-4 size-28 rounded-full border border-[oklch(0.8_0.11_84/0.18)]"
        />

        {row ? (
          <>
            <div className="relative z-[3] space-y-1 [transform:translateZ(30px)]">
              <p className="flex items-center gap-2 text-sm text-[oklch(0.85_0.09_88)]">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-[oklch(0.82_0.11_84)] opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-[oklch(0.82_0.11_84)]" />
                </span>
                {tx("Next patient")} · {when}
              </p>
              <Link
                href={`/patients/${row.patient_id}`}
                className="block font-heading text-3xl leading-tight font-medium text-balance hover:underline hover:decoration-[oklch(0.8_0.11_84)] hover:underline-offset-8 sm:text-4xl"
              >
                {row.patient_name}
              </Link>
              <p className="text-sm text-[oklch(0.86_0.03_150)]">
                {row.visit_type_name} · <EnumLabel kind="appointmentStatus" value={row.status} />
              </p>
            </div>
            <div className="relative z-[3] flex flex-wrap items-end justify-between gap-4 [transform:translateZ(20px)]">
              <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <div className="flex items-center gap-1.5">
                  <Clock className="size-4 text-[oklch(0.82_0.11_84)]" />
                  <dt className="sr-only">{tx("Time")}</dt>
                  <dd className="tabular-nums">{time(row.scheduled_start)}</dd>
                </div>
                <div className="flex items-center gap-1.5">
                  <Stethoscope className="size-4 text-[oklch(0.82_0.11_84)]" />
                  <dt className="sr-only">{tx("Doctor")}</dt>
                  <dd>{row.doctor_name}</dd>
                </div>
                {row.chair_label && (
                  <div className="flex items-center gap-1.5">
                    <Armchair className="size-4 text-[oklch(0.82_0.11_84)]" />
                    <dt className="sr-only">{tx("Chair")}</dt>
                    <dd>{row.chair_label}</dd>
                  </div>
                )}
              </dl>
              <Button
                size="sm"
                className="bg-[oklch(0.8_0.11_84)] text-[oklch(0.22_0.05_75)] shadow-elevation-low hover:bg-[oklch(0.85_0.1_86)]"
                render={<Link href="/reception" />}
              >
                {tx("Open reception")}
                <ArrowUpLeft className="size-4 ltr:-scale-x-100" />
              </Button>
            </div>
          </>
        ) : (
          <div className="relative z-[3] flex h-full flex-col justify-between gap-6">
            <div className="space-y-2">
              <p className="text-sm text-[oklch(0.85_0.09_88)]">{tx("Next patient")}</p>
              <p className="font-heading text-3xl font-medium">{tx("No more patients today")}</p>
              <p className="text-sm text-[oklch(0.86_0.03_150)]">
                {inTreatment > 0
                  ? tx("{count} still in treatment.", { count: inTreatment })
                  : tx("A calm moment. Book the next visit or review today's work.")}
              </p>
            </div>
            <Button
              size="sm"
              className="w-fit bg-[oklch(0.8_0.11_84)] text-[oklch(0.22_0.05_75)] hover:bg-[oklch(0.85_0.1_86)]"
              render={<Link href="/appointments" />}
            >
              <CalendarPlus className="size-4" />
              {tx("Open the calendar")}
            </Button>
          </div>
        )}
      </div>
    </TiltCard>
  );
}
