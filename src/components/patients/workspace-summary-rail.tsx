import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { ProgressRing } from "@/components/motion/progress-ring";
import { cn } from "@/lib/utils";

export interface SummaryRailItem {
  label: string;
  value: string;
  tone?: "default" | "warning" | "success";
  /** When set, the item becomes a link to the relevant tab (e.g. `?tab=recalls`) — the "clear route to that module" the item's number is a summary of. Omitted for items with no single natural destination (Last Visit's own record isn't a tab; Medical Alerts already has its detail in the hero above). */
  href?: string;
  /** Shown in the gold-ringed disc beside the label. */
  icon?: LucideIcon;
  /** 0–100. When set, a small progress ring with the percentage replaces the icon. */
  progress?: number;
}

/** Static column-count → class lookup — Tailwind can't see a template-built `grid-cols-${n}` string. */
const GRID_COLS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-2 md:grid-cols-3 2xl:grid-cols-5",
  6: "grid-cols-2 md:grid-cols-3 2xl:grid-cols-6",
};

const DISC_TONE = {
  default: "bg-primary/8 text-primary ring-gold/35",
  warning: "bg-warning/12 text-warning-text ring-warning/35",
  success: "bg-success/10 text-success-text ring-success/35",
} as const;

/**
 * The "what do I need to know right now" tiles beneath the workspace hero —
 * last visit, next appointment, active treatment, outstanding balance, alert
 * count. Each item is optional per-caller so it disappears cleanly when the
 * viewer lacks the relevant permission (billing/appointments) rather than
 * showing a zero. Tiles rise in one after another, and the linked ones lift
 * and show a small arrow on hover.
 */
export function WorkspaceSummaryRail({ items }: { items: SummaryRailItem[] }) {
  if (items.length === 0) return null;

  return (
    <div className={cn("grid gap-2.5 border-t border-border/70 px-4 py-4 sm:px-7 sm:py-5", GRID_COLS[Math.min(items.length, 6)])}>
      {items.map((item, index) => {
        const tone = item.tone ?? "default";
        const Icon = item.icon;
        const content = (
          <>
            {item.progress !== undefined ? (
              <ProgressRing value={item.progress} size={40}>
                <span className="text-[10px] font-semibold tabular-nums">{Math.round(item.progress)}%</span>
              </ProgressRing>
            ) : (
              Icon && (
                // Phones give the value the room instead.
                <span className={cn("hidden size-10 shrink-0 items-center justify-center rounded-full ring-1 sm:flex", DISC_TONE[tone])}>
                  <Icon className="size-4" aria-hidden="true" />
                </span>
              )
            )}
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{item.label}</span>
              <span
                className={cn(
                  "font-heading mt-0.5 block text-[15px] leading-snug font-medium break-words tabular-nums",
                  tone === "warning" && "text-warning-text",
                  tone === "success" && "text-success-text",
                )}
              >
                {item.value}
              </span>
            </span>
            {item.href && (
              <ArrowUpRight
                aria-hidden="true"
                className="size-3.5 shrink-0 text-gold-text opacity-0 transition-opacity duration-200 group-hover/tile:opacity-100 group-focus-visible/tile:opacity-100 rtl:-scale-x-100"
              />
            )}
          </>
        );
        const tileClass =
          "royal-rise group/tile flex items-center gap-3 rounded-xl bg-muted/35 px-3.5 py-3 ring-1 ring-border/70";
        const style = { animationDelay: `${120 + index * 60}ms` };

        return item.href ? (
          <Link
            key={item.label}
            href={item.href}
            scroll={false}
            style={style}
            className={cn(
              tileClass,
              "transition-[background-color,box-shadow,transform] duration-200 outline-none hover:-translate-y-0.5 hover:bg-card hover:shadow-elevation-low hover:ring-gold/40 focus-visible:ring-[3px] focus-visible:ring-ring/50",
            )}
          >
            {content}
          </Link>
        ) : (
          <div key={item.label} style={style} className={tileClass}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
