"use client";

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { DentraMark } from "@/components/brand/dentra-mark";
import { typography } from "@/lib/typography";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  NAV_ITEMS,
  NAV_SECTION_LABEL_KEYS,
  groupNavItemsBySection,
  isNavItemActive,
  visibleNavItems,
} from "@/components/layout/nav-items";
import { useBranches } from "@/components/branches/branch-provider";
import { useTranslation } from "@/components/locale-provider";
import type { StaffRole } from "@/types/domain";
import { useTx } from "@/components/locale-provider";

const COLLAPSE_STORAGE_KEY = "dentra:sidebar-collapsed";
const COLLAPSE_CHANGE_EVENT = "dentra:sidebar-collapsed-change";

function subscribeToCollapsePref(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(COLLAPSE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(COLLAPSE_CHANGE_EVENT, callback);
  };
}

function getCollapsePref() {
  return window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === "1";
}

function getCollapsePrefServerSnapshot() {
  return false;
}

export function Sidebar({ permissions, role }: { permissions: string[]; role: StaffRole }) {
  const tx = useTx();
  const pathname = usePathname();
  const { nav: dict } = useTranslation();
  const { multiBranch } = useBranches();
  const items = visibleNavItems(NAV_ITEMS, permissions, role, multiBranch);
  const groups = groupNavItemsBySection(items);

  // Reads the persisted preference through the external-store API rather than
  // effect+setState — the server has no notion of it, so getServerSnapshot
  // reports expanded and React reconciles the client value after hydration
  // without a markup mismatch; the (rare, one-time) flash for a returning
  // collapsed-mode user is preferable to fighting hydration for a low-stakes
  // layout preference.
  const collapsed = useSyncExternalStore(
    subscribeToCollapsePref,
    getCollapsePref,
    getCollapsePrefServerSnapshot,
  );

  // The active highlight is one element that glides from item to item instead
  // of each link painting its own. Positioned straight on the DOM (no state),
  // re-measured on navigation, collapse and any size change of the nav.
  const navRef = useRef<HTMLElement>(null);
  const glideRef = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const nav = navRef.current;
    const glide = glideRef.current;
    if (!nav || !glide) return;
    const place = () => {
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active) {
        glide.style.opacity = "0";
        delete nav.dataset.glide;
        return;
      }
      const first = nav.dataset.glide !== "ready";
      if (first) glide.style.transition = "none";
      glide.style.transform = `translateY(${active.offsetTop}px)`;
      glide.style.height = `${active.offsetHeight}px`;
      glide.style.opacity = "1";
      nav.dataset.glide = "ready";
      if (first) {
        void glide.offsetHeight;
        glide.style.transition = "";
      }
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [pathname, collapsed]);

  function toggleCollapsed() {
    const next = !getCollapsePref();
    window.localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? "1" : "0");
    window.dispatchEvent(new Event(COLLAPSE_CHANGE_EVENT));
  }

  return (
    <aside
      className={cn(
        "relative hidden shrink-0 flex-col border-e border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 md:flex",
        // A faint emerald glow from the top and a gold hairline on the inner edge.
        "bg-[radial-gradient(120%_40%_at_50%_0%,oklch(0.4_0.08_165/0.55),transparent_70%)]",
        collapsed ? "w-[68px]" : "w-64",
      )}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-0 w-px bg-gradient-to-b from-transparent via-[oklch(0.78_0.115_82/0.35)] to-transparent" />
      <div className={cn("flex h-16 items-center gap-2.5", collapsed ? "justify-center px-0" : "px-5")}>
        <DentraMark className="size-11" />
        {!collapsed && (
          <span className={cn(typography.sectionTitle, "text-royal-gold text-xl tracking-wide")}>{tx("Dentra")}</span>
        )}
      </div>

      <nav ref={navRef} className={cn("group/navroot relative flex-1 space-y-5 overflow-y-auto py-4", collapsed ? "px-2.5" : "px-3")}>
        <span
          ref={glideRef}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-0 rounded-lg bg-sidebar-accent opacity-0 shadow-[inset_0_0_0_1px_oklch(0.78_0.115_82/0.25),0_6px_18px_-8px_oklch(0.1_0.04_165/0.7)]",
            "transition-[transform,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            collapsed ? "inset-x-2.5" : "inset-x-3",
          )}
        >
          <span className="absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-sidebar-primary shadow-[0_0_10px_oklch(0.8_0.11_84/0.8)]" />
        </span>
        {groups.map(({ section, items: sectionItems }) => (
          <div key={section} className="space-y-1">
            {!collapsed && (
              <h2 className={cn(typography.eyebrow, "px-3 text-sidebar-primary/70")}>
                {dict[NAV_SECTION_LABEL_KEYS[section]]}
              </h2>
            )}
            {sectionItems.map(({ href, labelKey, icon: Icon }) => {
              const active = isNavItemActive(pathname, href);
              const label = dict[labelKey];
              const link = (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group/nav relative flex items-center gap-3 rounded-lg py-2 text-sm font-medium transition-all duration-150",
                    collapsed ? "justify-center px-0" : "px-3",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_0_0_0_1px_oklch(0.78_0.115_82/0.22)] group-data-[glide=ready]/navroot:bg-transparent group-data-[glide=ready]/navroot:shadow-none"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground hover:ps-3.5",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-sidebar-primary transition-opacity duration-150 group-data-[glide=ready]/navroot:hidden",
                      active ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <Icon className={cn("size-4 shrink-0 transition-colors", active && "text-sidebar-primary")} />
                  {!collapsed && <span className="truncate">{label}</span>}
                </Link>
              );

              if (!collapsed) return link;

              return (
                <Tooltip key={href}>
                  <TooltipTrigger render={link} />
                  <TooltipContent side="inline-end">{label}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        ))}
      </nav>

      <div className={cn("border-t border-sidebar-border py-2", collapsed ? "px-2.5" : "px-3")}>
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? dict.expandSidebar : dict.collapseSidebar}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg py-2 text-sm font-medium text-sidebar-foreground/50 transition-colors hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground",
            collapsed ? "justify-center px-0" : "px-3",
          )}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-4 shrink-0 rtl:-scale-x-100" />
          ) : (
            <PanelLeftClose className="size-4 shrink-0 rtl:-scale-x-100" />
          )}
          {!collapsed && dict.collapse}
        </button>
      </div>
    </aside>
  );
}
