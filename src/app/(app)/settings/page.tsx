import Link from "next/link";
import { Building2, CreditCard, GitBranch, Receipt, Users, UsersRound, SlidersHorizontal, Tags, ShieldCheck, KeyRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth/session";
import { getCurrentPermissions } from "@/lib/authz/session";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import { getLocale, getDictionary, getTx } from "@/lib/i18n/server";
import { typography } from "@/lib/typography";

/**
 * Settings hub — reachable by every signed-in staff member (Preferences is
 * a personal setting, not clinic configuration), with admin-only sections
 * conditionally rendered inside rather than gating the whole page. Doctors
 * remains this phase's only clinic-configuration section; grows as more are
 * built, same as before.
 */
export default async function SettingsPage() {
  const staff = await requireStaff();
  const [permissions, locale] = await Promise.all([getCurrentPermissions(), getLocale()]);
  const dict = getDictionary(locale).settings;
  const tx = await getTx();
  const canManageClinic = hasPermission(permissions, PERMISSIONS.SETTINGS_MANAGE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className={typography.pageTitle}>{dict.title}</h1>
        <p className="text-sm text-muted-foreground">{dict.subtitle}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <SlidersHorizontal className="size-4" />
              {dict.preferencesCardTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{dict.preferencesCardDescription}</p>
            <Button size="sm" render={<Link href="/settings/preferences" />}>
              {dict.managePreferences}
            </Button>
          </CardContent>
        </Card>

        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4" />
              {dict.accountCardTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{dict.accountCardDescription}</p>
            <Button size="sm" render={<Link href="/settings/account" />}>
              {dict.manageAccount}
            </Button>
          </CardContent>
        </Card>

        {canManageClinic && (
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="size-4" />
                {dict.clinicCardTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{dict.clinicCardDescription}</p>
              <Button size="sm" render={<Link href="/settings/clinic" />}>
                {dict.manageClinic}
              </Button>
            </CardContent>
          </Card>
        )}

        {canManageClinic && (
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <GitBranch className="size-4" />
                {tx("Branches")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{tx("Add your clinic's branches and choose the default one.")}</p>
              <Button size="sm" render={<Link href="/settings/branches" />}>
                {tx("Manage branches")}
              </Button>
            </CardContent>
          </Card>
        )}
        {canManageClinic && staff.clinic_id && (
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard className="size-4" />
                {tx("Subscription")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{tx("Your clinic's Dentra plan and payments.")}</p>
              <Button size="sm" render={<Link href="/settings/subscription" />}>
                {tx("Manage subscription")}
              </Button>
            </CardContent>
          </Card>
        )}
        {staff.role === "super_admin" && (
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Receipt className="size-4" />
                {tx("Dentra plans")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{tx("The plans clinics can subscribe to, and the length of the free trial.")}</p>
              <Button size="sm" render={<Link href="/settings/plans" />}>
                {tx("Manage plans")}
              </Button>
            </CardContent>
          </Card>
        )}

        {canManageClinic && (
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4" />
                {dict.doctorsCardTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{dict.doctorsCardDescription}</p>
              <Button size="sm" render={<Link href="/settings/doctors" />}>
                {dict.manageDoctors}
              </Button>
            </CardContent>
          </Card>
        )}

        {canManageClinic && (
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UsersRound className="size-4" />
                {dict.staffCardTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{dict.staffCardDescription}</p>
              <Button size="sm" render={<Link href="/settings/staff" />}>
                {dict.manageStaff}
              </Button>
            </CardContent>
          </Card>
        )}

        {canManageClinic && (
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Tags className="size-4" />
                {dict.priceListsCardTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{dict.priceListsCardDescription}</p>
              <Button size="sm" render={<Link href="/procedures/price-lists" />}>
                {dict.managePriceLists}
              </Button>
            </CardContent>
          </Card>
        )}

        {canManageClinic && (
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="size-4" />
                {dict.insuranceCardTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{dict.insuranceCardDescription}</p>
              <Button size="sm" render={<Link href="/settings/insurance" />}>
                {dict.manageInsurance}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
