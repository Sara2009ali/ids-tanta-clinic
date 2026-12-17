import { cn } from "@/lib/utils";

/** A dental chair under its lamp, drawn for Dentra (lucide has no dental chair). */
export function DentalChairIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-5 shrink-0", className)}>
      <path d="M4 14h9.5" strokeWidth="2.4" />
      <path d="M14 13.6 16.8 8" strokeWidth="2.4" />
      <path d="M17.6 6.1 18.2 5" strokeWidth="2" />
      <path d="M3.8 14.6 2.4 17.4" strokeWidth="2.1" />
      <path d="M9.5 15v4.5M6.5 19.5h6.5" strokeWidth="1.5" />
      <path d="M21 19.5V3h-4.5" strokeWidth="1.3" />
      <path d="M14.2 2.6h3.4" strokeWidth="1.7" />
    </svg>
  );
}
