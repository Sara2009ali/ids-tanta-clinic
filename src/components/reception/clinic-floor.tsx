"use client";

import Link from "next/link";
import { Coffee } from "lucide-react";
import { EnumLabel } from "@/components/enum-label";
import { MonogramAvatar } from "@/components/brand/monogram";
import { DentalChairIcon } from "@/components/reception/dental-chair-icon";
import { useLocale, useTx } from "@/components/locale-provider";
import { useNow } from "@/components/motion/use-now";
import { intlLocale } from "@/lib/i18n/format";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";
import { cn } from "@/lib/utils";
import type { AppointmentStatus } from "@/types/domain";

export interface FloorRow {
  id: string;
  scheduled_start: string;
  scheduled_end: string;
  status: AppointmentStatus;
  patient_id: string;
  patient_name: string;
  doctor_name: string;
  chair_id: string | null;
  chair_label: string | null;
}

export interface FloorChair {
  id: string;
  label: string;
}

const UPCOMING: AppointmentStatus[] = ["scheduled", "confirmed", "checked_in", "waiting"];
const WAITING: AppointmentStatus[] = ["checked_in", "waiting"];

const byStart = (a: FloorRow, b: FloorRow) => a.scheduled_start.localeCompare(b.scheduled_start);
const ms = (iso: string) => new Date(iso).getTime();

/** Gold progress ring through the booked slot: how much of it has passed. */
function SlotRing({ share, overtime }: { share: number; overtime: boolean }) {
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg viewBox="0 0 52 52" className={cn("size-14 -rotate-90", overtime && "animate-pulse")} aria-hidden="true">
      <circle cx="26" cy="26" r={radius} fill="none" stroke="oklch(1 0 0 / 0.14)" strokeWidth="4" />
      <circle
        className="chair-ring"
        cx="26"
        cy="26"
        r={radius}
        fill="none"
        stroke={overtime ? "oklch(0.86 0.12 80)" : "oklch(0.8 0.11 84)"}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - share)}
      />
    </svg>
  );
}

/**
 * Reception's live map of the clinic: one tile per chair (busy ones in
 * emerald with the patient, doctor and a ring through the booked slot; free
 * ones showing who is booked next), and the waiting room beside it. All
 * times are the booked times — the app doesn't record when a visit actually
 * started.
 */
export function ClinicFloor({
  chairs,
  rows,
  doctorPrefix,
}: {
  chairs: FloorChair[];
  rows: FloorRow[];
  /** "Dr." in the viewer's language. */
  doctorPrefix: string;
}) {
  const tx = useTx();
  const { locale } = useLocale();
  const now = useNow();
  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString(intlLocale(locale), { hour: "numeric", minute: "2-digit", timeZone: APP_TIMEZONE });

  const waiting = rows.filter((row) => WAITING.includes(row.status)).sort(byStart);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
        {chairs.map((chair, index) => {
          const chairRows = rows.filter((row) => row.chair_id === chair.id).sort(byStart);
          const current = chairRows.find((row) => row.status === "in_treatment") ?? null;
          const next =
            chairRows.find(
              (row) => row !== current && UPCOMING.includes(row.status) && (now === 0 || ms(row.scheduled_end) > now),
            ) ?? null;

          if (current) {
            const start = ms(current.scheduled_start);
            const end = ms(current.scheduled_end);
            const share = now === 0 || end <= start ? 0 : Math.min(1, Math.max(0, (now - start) / (end - start)));
            const overtime = now !== 0 && now > end;
            const left = now === 0 ? null : Math.round((end - now) / 60_000);

            return (
              <li
                key={chair.id}
                className="khatam royal-rise relative overflow-hidden rounded-2xl p-5 text-[oklch(0.96_0.015_88)] shadow-elevation-high gold-hairline"
                style={
                  {
                    animationDelay: `${index * 60}ms`,
                    background:
                      "radial-gradient(120% 90% at 100% 0%, oklch(0.42 0.085 165) 0%, transparent 55%), linear-gradient(160deg, oklch(0.33 0.075 165), oklch(0.23 0.05 168))",
                    "--khatam-opacity": "0.1",
                    "--khatam-mask": "radial-gradient(120% 100% at 100% 0%, black, transparent 70%)",
                  } as React.CSSProperties
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-3">
                    <p className="flex items-center gap-2 text-sm font-medium text-[oklch(0.86_0.09_86)]">
                      <DentalChairIcon className="size-5" />
                      {chair.label}
                    </p>
                    <div>
                      <Link href={`/patients/${current.patient_id}`} className="block truncate font-heading text-xl font-medium hover:underline hover:underline-offset-4">
                        {current.patient_name}
                      </Link>
                      <p className="truncate text-sm text-[oklch(0.86_0.03_150)]">
                        {doctorPrefix} {current.doctor_name}
                      </p>
                    </div>
                  </div>
                  <div className="relative shrink-0">
                    <SlotRing share={share} overtime={overtime} />
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="relative flex size-2">
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-[oklch(0.82_0.11_84)] opacity-60" />
                        <span className="relative inline-flex size-2 rounded-full bg-[oklch(0.82_0.11_84)]" />
                      </span>
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[oklch(0.8_0.11_84/0.2)] pt-3 text-xs">
                  <span className={cn("font-medium tabular-nums", overtime ? "text-[oklch(0.88_0.12_82)]" : "text-[oklch(0.9_0.02_88)]")}>
                    {left === null
                      ? tx("Booked until {time}", { time: time(current.scheduled_end) })
                      : overtime
                        ? tx("{minutes} min past the booked end", { minutes: -left })
                        : tx("{minutes} min left of the booking", { minutes: left })}
                  </span>
                  {next && (
                    <span className="truncate text-[oklch(0.82_0.03_150)]">
                      {tx("Next: {time}", { time: time(next.scheduled_start) })} · {next.patient_name}
                    </span>
                  )}
                </div>
              </li>
            );
          }

          const soon = next && now !== 0 ? Math.round((ms(next.scheduled_start) - now) / 60_000) : null;
          return (
            <li
              key={chair.id}
              className="royal-rise flex flex-col justify-between gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 shadow-elevation-low transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-elevation-high"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <DentalChairIcon className="size-5 text-primary" />
                  {chair.label}
                </p>
                <span className="rounded-full bg-success/12 px-2.5 py-0.5 text-xs font-medium text-success-text ring-1 ring-success/25">
                  {tx("Available now")}
                </span>
              </div>
              {next ? (
                <div className="flex items-center gap-3">
                  <MonogramAvatar name={next.patient_name} className="size-8 text-xs" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/patients/${next.patient_id}`} className="block truncate text-sm font-medium hover:underline">
                      {next.patient_name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {tx("Next: {time}", { time: time(next.scheduled_start) })} · <EnumLabel kind="appointmentStatus" value={next.status} />
                    </p>
                    {soon !== null && soon >= 0 && soon <= 30 && (
                      <span className="mt-1.5 inline-flex rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-medium text-gold-text tabular-nums ring-1 ring-gold/30">
                        {soon === 0 ? tx("Now") : tx("In {minutes} min", { minutes: soon })}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{tx("Nothing more booked on this chair today.")}</p>
              )}
            </li>
          );
        })}
      </ul>

      <section className="royal-rise rounded-2xl bg-card p-5 ring-1 ring-foreground/10 shadow-elevation-low" style={{ animationDelay: "120ms" }}>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="font-heading text-lg font-medium">{tx("Waiting room")}</h3>
          <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-semibold text-gold-text tabular-nums ring-1 ring-gold/30">
            {waiting.length}
          </span>
        </div>
        {waiting.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <span className="flex size-10 items-center justify-center rounded-full text-gold-text ring-1 ring-gold/35">
              <Coffee className="size-4" />
            </span>
            <p className="text-sm text-muted-foreground">{tx("No one is waiting.")}</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {waiting.map((row) => {
              const delay = now === 0 ? 0 : Math.floor((now - ms(row.scheduled_start)) / 60_000);
              return (
                <li key={row.id} className="flex items-center gap-3">
                  <MonogramAvatar name={row.patient_name} className="size-8 text-xs" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/patients/${row.patient_id}`} className="block truncate text-sm font-medium hover:underline">
                      {row.patient_name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {time(row.scheduled_start)} · {doctorPrefix} {row.doctor_name}
                      {row.chair_label ? ` · ${row.chair_label}` : ""}
                    </p>
                  </div>
                  {delay > 0 && (
                    <span className="shrink-0 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-medium text-gold-text tabular-nums ring-1 ring-gold/30">
                      {tx("{minutes} min delay", { minutes: delay })}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
