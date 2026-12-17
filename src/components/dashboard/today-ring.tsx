import { Card, CardContent } from "@/components/ui/card";
import { CountUp } from "@/components/motion/count-up";
import { cn } from "@/lib/utils";

export interface RingSegment {
  label: string;
  value: number;
  dot: string;
}

/**
 * Today's visits as a ring: the gold arc is the share already finished, the
 * big number is the total. Under it, the day broken down by status.
 */
export function TodayRing({
  title,
  total,
  done,
  doneLabel,
  segments,
}: {
  title: string;
  total: number;
  done: number;
  doneLabel: string;
  segments: RingSegment[];
}) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const share = total > 0 ? Math.min(1, done / total) : 0;

  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col items-center gap-5">
        <p className="self-start text-sm text-muted-foreground">{title}</p>
        <div className="relative size-36">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
            <defs>
              <linearGradient id="today-ring-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="oklch(0.86 0.1 88)" />
                <stop offset="1" stopColor="oklch(0.66 0.12 74)" />
              </linearGradient>
            </defs>
            <circle cx="60" cy="60" r={radius} fill="none" className="stroke-muted" strokeWidth="9" />
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="url(#today-ring-gold)"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - share)}
              className="transition-[stroke-dashoffset] duration-1000 ease-out [animation:today-ring_1.2s_cubic-bezier(0.22,1,0.36,1)_both]"
              style={{ ["--ring-from" as string]: String(circumference) }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-heading text-4xl font-medium">
              <CountUp value={total} />
            </span>
            <span className="text-xs text-muted-foreground">{doneLabel}</span>
          </div>
        </div>
        <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
          {segments.map((segment) => (
            <li key={segment.label} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", segment.dot)} />
              <span className="font-medium tabular-nums">{segment.value}</span>
              <span className="truncate text-muted-foreground">{segment.label}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
