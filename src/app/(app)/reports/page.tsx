import {
  Activity,
  Banknote,
  BarChart3,
  Boxes,
  CalendarDays,
  ClipboardList,
  HandCoins,
  Receipt,
  RotateCcw,
  Stethoscope,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { RoyalTile } from "@/components/layout/royal-tile";
import { TreasuryBand, type TreasuryMetric } from "@/components/billing/treasury-band";
import { getBillingDashboardCounts } from "@/lib/billing/queries";
import {
  getAppointmentCount,
  getCancellationStats,
  getNewPatientCount,
  getRevenueTotal,
} from "@/lib/reports/queries";
import { defaultReportRange } from "@/lib/reports/date-range";
import { getCurrentPermissions, requirePermission } from "@/lib/authz/session";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";
import { msg } from "@/lib/i18n/ui-text";

const CATEGORIES = [
  { href: "/reports/revenue", label: msg("Revenue"), description: msg("Collections and outstanding balances."), icon: Wallet, permission: PERMISSIONS.BILLING_VIEW },
  { href: "/reports/appointments", label: msg("Appointments"), description: msg("Volume, cancellations, and no-shows."), icon: CalendarDays, permission: PERMISSIONS.APPOINTMENTS_VIEW },
  { href: "/reports/patients", label: msg("Patients"), description: msg("Growth, new vs. returning."), icon: Users, permission: PERMISSIONS.PATIENTS_VIEW },
  { href: "/reports/doctors", label: msg("Doctors"), description: msg("Production, collections, top doctors."), icon: Stethoscope, permission: PERMISSIONS.BILLING_VIEW },
  { href: "/reports/compensation", label: msg("Compensation"), description: msg("Clinic-wide compensation summary."), icon: HandCoins, permission: PERMISSIONS.COMPENSATION_VIEW },
  { href: "/reports/procedures", label: msg("Procedures"), description: msg("Top procedures, payment methods."), icon: Receipt, permission: PERMISSIONS.BILLING_VIEW },
  { href: "/reports/inventory", label: msg("Inventory"), description: msg("Stock value, low stock, expiring soon."), icon: Boxes, permission: PERMISSIONS.INVENTORY_VIEW },
  {
    href: "/reports/treatment-plans",
    label: msg("Treatment Plans"),
    description: msg("Plan conversion, planned vs. performed treatment."),
    icon: ClipboardList,
    permission: PERMISSIONS.CLINICAL_VIEW,
  },
  {
    href: "/reports/clinical-activity",
    label: msg("Clinical Activity"),
    description: msg("Procedure activity and doctor workload, by count."),
    icon: Activity,
    permission: PERMISSIONS.CLINICAL_VIEW,
  },
  {
    href: "/reports/recalls",
    label: msg("Recalls"),
    description: msg("Due, overdue, scheduled, and completed recalls."),
    icon: RotateCcw,
    permission: PERMISSIONS.CLINICAL_VIEW,
  },
  {
    href: "/reports/cash-reconciliation",
    label: msg("Cash Reconciliation"),
    description: msg("Recorded payment activity by method, net of refunds."),
    icon: Banknote,
    permission: PERMISSIONS.BILLING_VIEW,
  },
  {
    href: "/reports/referral-sources",
    label: msg("Referral Sources"),
    description: msg("Where new patients say they heard about the clinic."),
    icon: UserPlus,
    permission: PERMISSIONS.PATIENTS_VIEW,
  },
] as const;

/**
 * reports.view alone is never sufficient here — every KPI and category tile
 * below is additionally gated on the module permission its data actually
 * comes from (billing.view for money, compensation.view for compensation,
 * etc.), per the approved architecture's Security Review. A role like
 * dentist holds reports.view but not billing.view/compensation.view, and
 * must see neither the financial KPIs nor those category tiles — verified
 * against the real role_permissions data in 0007_reapply_rbac.sql, not
 * assumed.
 */
export default async function ReportsHubPage() {
  const tx = await getTx();
  await requirePermission(PERMISSIONS.REPORTS_VIEW);
  const permissions = await getCurrentPermissions();

  const canViewBilling = hasPermission(permissions, PERMISSIONS.BILLING_VIEW);
  const canViewAppointments = hasPermission(permissions, PERMISSIONS.APPOINTMENTS_VIEW);
  const canViewPatients = hasPermission(permissions, PERMISSIONS.PATIENTS_VIEW);

  const range = defaultReportRange();

  const [revenueTotal, billingCounts, appointmentCount, cancellationStats, newPatientCount] = await Promise.all([
    canViewBilling ? getRevenueTotal(range) : Promise.resolve(0),
    canViewBilling ? getBillingDashboardCounts() : Promise.resolve(null),
    canViewAppointments ? getAppointmentCount(range) : Promise.resolve(0),
    canViewAppointments ? getCancellationStats(range) : Promise.resolve(null),
    canViewPatients ? getNewPatientCount(range) : Promise.resolve(0),
  ]);

  const cancellationRate =
    cancellationStats && cancellationStats.totalCount > 0
      ? Math.round(((cancellationStats.cancelledCount + cancellationStats.noShowCount) / cancellationStats.totalCount) * 100)
      : null;

  const visibleCategories = CATEGORIES.filter((category) => hasPermission(permissions, category.permission));

  const month = new Intl.DateTimeFormat(intlLocale(tx.locale), {
    month: "long",
    year: "numeric",
    timeZone: APP_TIMEZONE,
  }).format(new Date());

  // Only the figures this role may see; the band leaves out the coin when money is hidden.
  const metrics: TreasuryMetric[] = [];
  if (canViewBilling) {
    metrics.push({ label: tx("Outstanding"), value: billingCounts?.outstandingTotal ?? 0, decimals: 2, gold: true, href: "/reports/revenue" });
  }
  if (canViewAppointments) {
    metrics.push({
      label: tx("Appointments (this month)"),
      value: appointmentCount,
      href: "/reports/appointments",
      note: cancellationRate !== null ? tx("{percent}% cancelled", { percent: cancellationRate }) : undefined,
    });
  }
  if (canViewPatients) {
    metrics.push({ label: tx("New patients (this month)"), value: newPatientCount, href: "/reports/patients" });
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={tx("Overview")}
        title={tx("Reports")}
        description={tx("Clinic performance this month, with drill-downs by category.")}
      />

      {(canViewBilling || metrics.length > 0) && (
        <TreasuryBand
          primary={canViewBilling ? { label: tx("Revenue (this month)"), value: revenueTotal, decimals: 2 } : undefined}
          caption={month}
          metrics={metrics}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleCategories.map((category, index) => (
          <RoyalTile
            key={category.href}
            href={category.href}
            icon={category.icon}
            title={tx(category.label)}
            description={tx(category.description)}
            index={index}
          />
        ))}
      </div>

      {visibleCategories.length === 0 && (
        <EmptyState icon={BarChart3} title={tx("No report categories are available for your role yet.")} />
      )}
    </div>
  );
}
