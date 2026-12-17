import * as React from "react";
import { Inbox } from "lucide-react";

import { cn } from "@/lib/utils";
import { EMPTY_STATE_ILLUSTRATIONS, type EmptyStateIllustrationName } from "@/components/ui/empty-state-illustration";

/**
 * Shared empty-state shell for tables/lists across every module — replaces
 * the near-identical "rounded-xl border-dashed ... py-16" divs that were
 * hand-duplicated per table. Copy/icon/action stay per-usage; only the
 * container and rhythm are standardized.
 *
 * `illustration` is an opt-in, larger visual for genuine first-run moments
 * (an empty patients/invoices/products list) — reserved for the handful of
 * screens where "teach and guide" is worth more visual weight than a plain
 * icon. Everywhere else (filtered-to-zero-results, a sub-tab with nothing
 * yet) stays on the lighter `icon` treatment so illustrations don't become
 * visual noise themselves.
 */
function EmptyState({
  icon: Icon,
  illustration,
  title,
  description,
  action,
  className,
  style,
  ...props
}: React.ComponentProps<"div"> & {
  icon?: React.ComponentType<{ className?: string }>;
  illustration?: EmptyStateIllustrationName;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  const Illustration = illustration ? EMPTY_STATE_ILLUSTRATIONS[illustration] : undefined;
  // Every empty state gets at least a subtle icon — a bare heading with no visual
  // anchor reads as an unstyled placeholder rather than a designed "nothing here" moment.
  const ResolvedIcon = Icon ?? Inbox;

  return (
    <div
      data-slot="empty-state"
      className={cn(
        // The khatam lattice glows faintly from the middle of the dashed frame.
        "khatam flex animate-in flex-col items-center gap-3 rounded-2xl border border-dashed border-gold/30 px-6 py-14 text-center fade-in duration-150",
        className,
      )}
      style={
        {
          "--khatam-opacity": "0.07",
          "--khatam-mask": "radial-gradient(closest-side, black, transparent)",
          ...style,
        } as React.CSSProperties
      }
      {...props}
    >
      {Illustration ? (
        <Illustration className="mb-1 h-[72px] w-auto" />
      ) : (
        <div className="flex size-11 items-center justify-center rounded-full bg-gradient-to-b from-primary/12 to-transparent text-gold-text ring-1 ring-gold/35">
          <ResolvedIcon className="size-[18px]" />
        </div>
      )}
      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export { EmptyState };
