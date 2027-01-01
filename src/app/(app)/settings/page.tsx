import {
  Building2,
  CreditCard,
  GitBranch,
  KeyRound,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { RoyalTile } from "@/components/layout/royal-tile";
import { KhatamStar } from "@/components/brand/ornament";
import { listBranches } from "@/lib/branches/queries";
import { isDemoClinic } from "@/lib/demo/config";
import { requireStaff } from "@/lib/auth/session";
import { getCurrentPermissions } from "@/lib/authz/session";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import { getLocale, getDictionary, getTx } from "@/lib/i18n/server";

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

  // One-branch clinics never see branches here; opening a second one starts from Clinic settings.
  const hasBranches = canManageClinic && (await listBranches()).length > 1;

  type Tile = { href: string; icon: LucideIcon; title: string; description: string };
  const personal: Tile[] = [
    { href: "/settings/preferences", icon: SlidersHorizontal, title: dict.preferencesCardTitle, description: dict.preferencesCardDescription },
    { href: "/settings/account", icon: KeyRound, title: dict.accountCardTitle, description: dict.accountCardDescription },
  ];
  const clinic: Tile[] = canManageClinic
    ? [
        { href: "/settings/clinic", icon: Building2, title: dict.clinicCardTitle, description: dict.clinicCardDescription },
        ...(hasBranches
          ? [{ href: "/settings/branches", icon: GitBranch, title: tx("Branches"), description: tx("Add your clinic's branches and choose the default one.") }]
          : []),
        { href: "/settings/doctors", icon: Users, title: dict.doctorsCardTitle, description: dict.doctorsCardDescription },
        { href: "/settings/staff", icon: UsersRound, title: dict.staffCardTitle, description: dict.staffCardDescription },
        { href: "/procedures/price-lists", icon: Tags, title: dict.priceListsCardTitle, description: dict.priceListsCardDescription },
        { href: "/settings/insurance", icon: ShieldCheck, title: dict.insuranceCardTitle, description: dict.insuranceCardDescription },
      ]
    : [];
  const plans: Tile[] = [
    ...(canManageClinic && staff.clinic_id && !isDemoClinic(staff.clinic_id)
      ? [{ href: "/settings/subscription", icon: CreditCard, title: tx("Subscription"), description: tx("Your clinic's Dentra plan and payments.") }]
      : []),
    ...(staff.role === "super_admin"
      ? [{ href: "/settings/plans", icon: Receipt, title: tx("Dentra plans"), description: tx("The plans clinics can subscribe to, and the length of the free trial.") }]
      : []),
  ];
  const groups = [
    { label: tx("Personal"), tiles: personal },
    { label: tx("Clinic setup"), tiles: clinic },
    { label: tx("Plans and billing"), tiles: plans },
  ].filter((group) => group.tiles.length > 0);

  let index = 0;
  return (
    <div className="space-y-8">
      <PageHeader title={dict.title} description={dict.subtitle} />

      {groups.map((group) => (
        <section key={group.label} className="space-y-3">
          <h2 className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-gold-text">
            <KhatamStar className="size-3.5" />
            {group.label}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {group.tiles.map((tile) => (
              <RoyalTile key={tile.href} {...tile} index={index++} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
