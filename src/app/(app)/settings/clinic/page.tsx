import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { BackLink } from "@/components/layout/back-link";
import { ClinicSettingsForm } from "@/components/clinic/clinic-settings-form";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { getClinicForSettings } from "@/lib/clinic/queries";
import { getLocale, getDictionary } from "@/lib/i18n/server";
import { typography } from "@/lib/typography";
import { getTx } from "@/lib/i18n/server";

/**
 * Clinic identity + regional settings — the one place an admin edits the
 * clinics row created at sign-up (lib/onboarding/actions.ts). Hard-gated on
 * SETTINGS_MANAGE, same as every other clinic-configuration page
 * (Doctors, Staff, Insurance).
 */
export default async function ClinicSettingsPage() {
  const tx = await getTx();
  const staff = await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
  const locale = await getLocale();
  const dict = getDictionary(locale).clinic;

  if (!staff.clinic_id) {
    notFound();
  }

  const clinic = await getClinicForSettings(staff.clinic_id);
  if (!clinic) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <BackLink href="/settings" ariaLabel={tx("Back to settings")} />
        <div>
          <h1 className={typography.pageTitle}>{dict.pageTitle}</h1>
          <p className="text-sm text-muted-foreground">{dict.pageSubtitle}</p>
        </div>
      </div>

      <Card className="max-w-2xl">
        <CardContent>
          <ClinicSettingsForm clinic={clinic} />
        </CardContent>
      </Card>
    </div>
  );
}
