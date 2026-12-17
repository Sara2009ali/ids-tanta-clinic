import { CountUp } from "@/components/motion/count-up";
import { LiveClock } from "@/components/reception/live-clock";
import { cn } from "@/lib/utils";

export interface LiveBandMetric {
  label: string;
  value: number;
}

/**
 * The front desk's control strip: a "live" clock and today's key numbers on
 * one emerald band with the khatam lattice, separated by gold hairlines.
 */
export function LiveBand({ liveLabel, metrics }: { liveLabel: string; metrics: LiveBandMetric[] }) {
  return (
    <section
      className="khatam royal-rise overflow-hidden rounded-2xl text-[oklch(0.96_0.015_88)] shadow-elevation-high gold-hairline"
      style={
        {
          background:
            "radial-gradient(80% 140% at 100% 0%, oklch(0.42 0.085 165) 0%, transparent 60%), linear-gradient(160deg, oklch(0.32 0.075 165), oklch(0.22 0.05 168))",
          "--khatam-opacity": "0.09",
          "--khatam-mask": "linear-gradient(90deg, transparent, black 30%, black 70%, transparent)",
        } as React.CSSProperties
      }
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-5">
        <div className="col-span-2 flex items-center gap-3 border-[oklch(0.8_0.11_84/0.22)] px-6 py-5 max-xl:border-b sm:col-span-4 xl:col-span-1">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[oklch(0.82_0.11_84)] opacity-70" />
            <span className="relative inline-flex size-2.5 rounded-full bg-[oklch(0.82_0.11_84)]" />
          </span>
          <div>
            <p className="text-xs font-medium tracking-wide text-[oklch(0.85_0.09_88)]">{liveLabel}</p>
            <LiveClock className="font-heading text-2xl font-medium tabular-nums" />
          </div>
        </div>
        {metrics.map((metric, index) => (
          <div
            key={metric.label}
            className={cn("border-[oklch(0.8_0.11_84/0.22)] px-6 py-5", index === 0 ? "xl:border-s" : "sm:border-s")}
          >
            <p className="truncate text-xs text-[oklch(0.86_0.03_150)]">{metric.label}</p>
            <p className="font-heading text-3xl font-medium">
              <CountUp value={metric.value} />
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
