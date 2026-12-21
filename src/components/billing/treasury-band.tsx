import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CountUp } from "@/components/motion/count-up";
import { RoyalCoin } from "@/components/motion/royal-coin";
import { cn } from "@/lib/utils";

export interface TreasuryMetric {
  label: string;
  value: number;
  /** 2 for money, 0 for counts. */
  decimals?: number;
  /** Makes the cell a link, e.g. to the invoice list filtered to this status. */
  href?: string;
  /** Gold figure, for the number that needs chasing. */
  gold?: boolean;
  /** A short line under the figure, e.g. "8% cancelled". */
  note?: string;
}

/**
 * Billing's treasury strip: the gold medallion and this month's collections
 * on an emerald band with the khatam lattice, then the other figures behind
 * gold hairlines. Figures count up once; linked cells lift on hover.
 */
export function TreasuryBand({
  primary,
  caption,
  metrics,
}: {
  /** The headline figure beside the gold coin. Leave out for a band of plain figures. */
  primary?: TreasuryMetric;
  /** Under the primary figure, e.g. the month's name. */
  caption?: string;
  metrics: TreasuryMetric[];
}) {
  return (
    <section
      className="khatam royal-rise overflow-hidden rounded-2xl text-[oklch(0.96_0.015_88)] shadow-elevation-high gold-hairline"
      style={
        {
          background:
            "radial-gradient(70% 150% at 0% 0%, oklch(0.8 0.11 84 / 0.14), transparent 55%), radial-gradient(80% 140% at 100% 0%, oklch(0.42 0.085 165) 0%, transparent 60%), linear-gradient(160deg, oklch(0.32 0.075 165), oklch(0.22 0.05 168))",
          "--khatam-opacity": "0.09",
          "--khatam-mask": "linear-gradient(90deg, transparent, black 30%, black 70%, transparent)",
        } as React.CSSProperties
      }
    >
      <div
        className={cn(
          "grid",
          primary
            ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-[1.35fr_repeat(3,1fr)]"
            : "grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]",
        )}
      >
        {primary && (
        <div className="col-span-2 flex items-center gap-4 border-[oklch(0.8_0.11_84/0.22)] px-6 py-5 max-xl:border-b sm:col-span-3 xl:col-span-1">
          <RoyalCoin />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium tracking-wide text-[oklch(0.85_0.09_88)]">{primary.label}</p>
            <p className="font-heading text-3xl font-medium sm:text-4xl">
              <CountUp value={primary.value} decimals={primary.decimals} />
            </p>
            {caption && <p className="text-xs text-[oklch(0.86_0.03_150)]">{caption}</p>}
          </div>
        </div>
        )}
        {metrics.map((metric, index) => {
          const body = (
            <>
              <p className="flex items-center gap-1 truncate text-xs text-[oklch(0.86_0.03_150)]">
                {metric.label}
                {metric.href && (
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-3 opacity-0 transition-opacity group-hover/metric:opacity-100 group-focus-visible/metric:opacity-100 rtl:-scale-x-100"
                  />
                )}
              </p>
              <p className={cn("font-heading text-3xl font-medium", metric.gold && "text-[oklch(0.84_0.11_84)]")}>
                <CountUp value={metric.value} decimals={metric.decimals} />
              </p>
              {metric.note && <p className="truncate text-xs text-[oklch(0.86_0.03_150)]">{metric.note}</p>}
            </>
          );
          const cellClass = cn(
            "group/metric block border-[oklch(0.8_0.11_84/0.22)] px-6 py-5 text-start",
            !primary
              ? index > 0 && "border-s"
              : index === 0
                ? "xl:border-s"
                : index === 2
                  ? "max-sm:col-span-2 max-sm:border-t sm:border-s"
                  : "border-s",
          );
          return metric.href ? (
            <Link
              key={metric.label}
              href={metric.href}
              className={cn(cellClass, "transition-colors outline-none hover:bg-white/[0.06] focus-visible:bg-white/[0.08]")}
            >
              {body}
            </Link>
          ) : (
            <div key={metric.label} className={cellClass}>
              {body}
            </div>
          );
        })}
      </div>
    </section>
  );
}
