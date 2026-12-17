"use client";

import { useEffect, useRef } from "react";

function numberFormat(decimals: number) {
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/**
 * A number that counts up from 0 once, on first paint. The final value is
 * rendered on the server, so it's correct without JavaScript and for screen
 * readers; the animation only rewrites the text while it runs.
 */
export function CountUp({
  value,
  durationMs = 900,
  decimals = 0,
}: {
  value: number;
  durationMs?: number;
  /** Fixed decimal places, e.g. 2 for money (matches formatCurrency). */
  decimals?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || value <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const formatter = numberFormat(decimals);
    let frame = 0;
    const start = performance.now();
    const tick = (time: number) => {
      // rAF timestamps can be a hair earlier than `start`; never count below zero.
      const progress = Math.min(1, Math.max(0, (time - start) / durationMs));
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = formatter.format(decimals > 0 ? value * eased : Math.round(value * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = formatter.format(value);
    };
  }, [value, durationMs, decimals]);

  return (
    <span ref={ref} className="tabular-nums">
      {numberFormat(decimals).format(value)}
    </span>
  );
}
