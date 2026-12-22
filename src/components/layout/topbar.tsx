import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { UserMenu } from "@/components/layout/user-menu";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PageTitle } from "@/components/layout/page-title";
import { QuickPatientSearch } from "@/components/appointments/quick-patient-search";
import { NotificationBellServer } from "@/components/notifications/notification-bell-server";
import { BranchSwitcher } from "@/components/branches/branch-switcher";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import { cn } from "@/lib/utils";
import type { StaffRole } from "@/types/domain";

export function Topbar({
  fullName,
  role,
  permissions,
  multiBranch,
}: {
  fullName: string;
  role: StaffRole;
  permissions: string[];
  /** The branch picker needs room, so the search box waits for a wider screen. */
  multiBranch: boolean;
}) {
  return (
    <header className="relative z-10 flex h-16 shrink-0 items-center gap-3 border-b border-border/70 bg-background/80 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 sm:gap-4 sm:px-6">
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[oklch(0.76_0.115_82/0.4)] to-transparent" />
      <MobileNav permissions={permissions} role={role} />
      <PageTitle />
      <div className="ms-auto flex min-w-0 items-center gap-2 sm:gap-3">
        <InstallAppButton />
        <BranchSwitcher />
        <div className={cn("hidden w-72 min-w-0 [&_input]:w-full", multiBranch ? "xl:block" : "lg:block")}>
          <QuickPatientSearch />
        </div>
        <Suspense fallback={<Skeleton className="size-8 rounded-lg" />}>
          <NotificationBellServer />
        </Suspense>
        <UserMenu fullName={fullName} role={role} />
      </div>
    </header>
  );
}
