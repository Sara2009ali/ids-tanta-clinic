import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Dentra's mark: a gold molar outline on a deep emerald tile. Pure SVG so it
 * stays crisp at any size and needs no image request.
 */
export function DentraMark({ className, tile = true }: { className?: string; tile?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="oklch(0.9 0.09 90)" />
          <stop offset="0.5" stopColor="oklch(0.78 0.12 82)" />
          <stop offset="1" stopColor="oklch(0.6 0.11 72)" />
        </linearGradient>
        <linearGradient id={`t${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="oklch(0.36 0.08 165)" />
          <stop offset="1" stopColor="oklch(0.24 0.06 165)" />
        </linearGradient>
      </defs>
      {tile && <rect x="0.5" y="0.5" width="31" height="31" rx="9" fill={`url(#t${id})`} stroke={`url(#g${id})`} strokeOpacity="0.45" />}
      <path
        d="M9.2 9.4c0-2.6 2.9-3.3 4.9-2 1.3.8 2.6.8 3.8 0 2-1.3 4.9-.6 4.9 2 0 3.3-.9 6-1.8 8.4-.9 2.6-1.2 7.4-2.9 7.4-1.3 0-1.4-4-2.1-5.6-.7 1.6-.8 5.6-2.1 5.6-1.7 0-2-4.8-2.9-7.4-.9-2.4-1.8-5.1-1.8-8.4Z"
        fill="none"
        stroke={`url(#g${id})`}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M12.6 11.2c1.1.6 2.3.9 3.4.9" fill="none" stroke={`url(#g${id})`} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}
