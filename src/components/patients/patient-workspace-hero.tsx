import { Fragment, type ReactNode } from "react";
import { Mail, Phone, ShieldAlert } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MonogramAvatar } from "@/components/brand/monogram";
import { PatientStatusBadge } from "@/components/patients/status-badge";
import { MedicalAlertBadge } from "@/components/patients/medical-alert-badge";
import { EnumLabel } from "@/components/enum-label";
import type { PatientMedicalAlert, PatientStatus } from "@/types/domain";
import { getTx } from "@/lib/i18n/server";

/** The emerald cover: khatam lattice fading downward, a soft gold light in one corner. */
const COVER_STYLE = {
  background:
    "radial-gradient(55% 170% at 88% 0%, oklch(0.8 0.11 84 / 0.2), transparent 62%), radial-gradient(70% 150% at 0% 100%, oklch(0.42 0.085 165), transparent 66%), linear-gradient(160deg, oklch(0.33 0.075 165), oklch(0.23 0.05 168))",
  "--khatam-opacity": "0.13",
  "--khatam-mask": "linear-gradient(180deg, black, transparent 92%)",
} as React.CSSProperties;

/**
 * The identity + "what needs my attention right now" surface for a patient's
 * workspace: an emerald cover with the khatam lattice, the patient's photo or
 * monogram set into it inside a gold ring, the name in the serif face, and the
 * summary tiles underneath. Everything here is either already on the page
 * (patient row, resolved photo URL, alerts) or a pure display-only reduction
 * over data the page already fetched — no new queries live behind this.
 */
export async function PatientWorkspaceHero({
  fullName,
  patientNumber,
  status,
  photoUrl,
  age,
  gender,
  phone,
  email,
  alerts,
  actions,
  rail,
}: {
  fullName: string;
  patientNumber: string;
  status: PatientStatus;
  photoUrl: string | null;
  age: number | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  alerts: PatientMedicalAlert[];
  actions: ReactNode;
  rail: ReactNode;
}) {
  const tx = await getTx();

  const facts: ReactNode[] = [
    <span
      key="number"
      dir="ltr"
      className="rounded-md bg-gold/10 px-1.5 py-0.5 font-mono text-xs font-medium text-gold-text ring-1 ring-gold/35"
    >
      #{patientNumber}
    </span>,
    age !== null && <span key="age">{tx("{age} yrs", { age })}</span>,
    gender && (
      <span key="gender">
        <EnumLabel kind="gender" value={gender} />
      </span>
    ),
    phone && (
      <a
        key="phone"
        href={`tel:${phone.replace(/[^\d+]/g, "")}`}
        className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
      >
        <Phone className="size-3.5" aria-hidden="true" />
        <span dir="ltr">{phone}</span>
      </a>
    ),
    email && (
      <span key="email" className="inline-flex min-w-0 items-center gap-1.5">
        <Mail className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{email}</span>
      </span>
    ),
  ].filter(Boolean);

  return (
    <div className="royal-rise overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
      <div aria-hidden="true" className="khatam h-24 sm:h-28" style={COVER_STYLE}>
        <span className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
      </div>

      <div className="flex flex-col gap-5 px-5 pb-6 sm:px-7 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:gap-5">
          <div className="relative -mt-12 w-fit shrink-0 rounded-full bg-card p-1.5 shadow-elevation-high sm:-mt-14">
            {photoUrl ? (
              <Avatar className="size-24 ring-1 ring-gold/50 after:hidden sm:size-28">
                <AvatarImage src={photoUrl} alt={fullName} />
                <AvatarFallback className="bg-transparent">
                  <MonogramAvatar name={fullName} className="size-full text-3xl ring-0 ring-offset-0" />
                </AvatarFallback>
              </Avatar>
            ) : (
              <MonogramAvatar name={fullName} className="size-24 text-3xl ring-gold/60 sm:size-28 sm:text-4xl" />
            )}
          </div>

          <div className="min-w-0 space-y-2.5 sm:pb-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h1 className="font-heading text-3xl font-medium tracking-tight text-balance">{fullName}</h1>
              <PatientStatusBadge status={status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-sm text-muted-foreground">
              {facts.map((fact, index) => (
                <Fragment key={index}>
                  {index > 0 && <span aria-hidden="true" className="size-1 rounded-full bg-gold/60" />}
                  {fact}
                </Fragment>
              ))}
            </div>
            {alerts.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <ShieldAlert className="size-4 text-warning-text" aria-hidden="true" />
                {alerts.map((alert) => (
                  <MedicalAlertBadge key={alert.id} label={alert.label} severity={alert.severity} />
                ))}
              </div>
            )}
          </div>
        </div>

        {actions && <div className="flex shrink-0 flex-wrap items-start gap-2 lg:pb-1">{actions}</div>}
      </div>

      {rail}
    </div>
  );
}
