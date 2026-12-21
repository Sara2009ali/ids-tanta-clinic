import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { TiltCard } from "@/components/motion/tilt-card";

/**
 * A hub tile (Reports, Settings): an emerald icon seal with a gold ring, a
 * serif title and one line of description. The whole tile is the link; it
 * leans toward the pointer, its ring turns gold and a gold rule draws along
 * the bottom on hover. Tiles rise in one after another.
 */
export function RoyalTile({
  href,
  icon: Icon,
  title,
  description,
  index = 0,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
  /** Position in its grid, for the staggered entrance. */
  index?: number;
}) {
  return (
    <Link
      href={href}
      className="group/tile royal-rise block h-full rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      style={{ animationDelay: `${80 + Math.min(index, 12) * 50}ms` }}
    >
      <TiltCard
        maxTilt={4}
        wrapperClassName="h-full"
        className="h-full overflow-hidden rounded-2xl bg-card p-5 shadow-elevation-low ring-1 ring-border transition-[transform,box-shadow] group-hover/tile:shadow-elevation-high group-hover/tile:ring-gold/45"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(160deg,oklch(0.36_0.08_165),oklch(0.26_0.06_167))] text-[oklch(0.86_0.1_86)] shadow-elevation-low ring-1 ring-gold/40">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 text-muted-foreground/50 transition-[color,translate] duration-200 group-hover/tile:-translate-y-0.5 group-hover/tile:translate-x-0.5 group-hover/tile:text-gold-text rtl:-scale-x-100 rtl:group-hover/tile:-translate-x-0.5"
          />
        </div>
        <h3 className="mt-4 font-heading text-lg leading-snug font-medium">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        <span
          aria-hidden="true"
          className="absolute inset-x-5 bottom-0 h-px origin-left scale-x-0 bg-[linear-gradient(90deg,transparent,var(--color-gold),transparent)] transition-transform duration-500 group-hover/tile:scale-x-100 rtl:origin-right"
        />
      </TiltCard>
    </Link>
  );
}
