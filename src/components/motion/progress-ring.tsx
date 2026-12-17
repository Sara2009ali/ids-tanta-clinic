import { cn } from "@/lib/utils";

/**
 * A thin ring that fills to `value` (0–100) once, on first paint. Pure CSS
 * (`.ring-fill` in globals.css), so it works in server components too. The
 * arc is emerald while there is work left and turns gold when it is complete.
 */
export function ProgressRing({
  value,
  size = 40,
  stroke = 3,
  className,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  className?: string;
  children?: React.ReactNode;
}) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  const radius = (size - stroke) / 2;
  const center = size / 2;

  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle cx={center} cy={center} r={radius} fill="none" strokeWidth={stroke} className="stroke-border" />
        {clamped > 0 && (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1 - clamped / 100}
            className={cn("ring-fill", clamped >= 100 ? "stroke-gold" : "stroke-primary")}
          />
        )}
      </svg>
      {children !== undefined && <span className="relative">{children}</span>}
    </span>
  );
}
