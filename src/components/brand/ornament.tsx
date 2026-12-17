import { cn } from "@/lib/utils";

/** The eight-point star (khatam): two squares, one turned 45°. */
export function KhatamStar({ className, filled = false }: { className?: string; filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-3.5 shrink-0", className)}>
      <g
        fill={filled ? "currentColor" : "none"}
        fillOpacity={filled ? 0.18 : undefined}
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      >
        <rect x="5.5" y="5.5" width="13" height="13" />
        <path d="M12 2.8 21.2 12 12 21.2 2.8 12Z" />
      </g>
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </svg>
  );
}

/** A gold hairline with the star in the middle — a quiet royal section break. */
export function OrnamentDivider({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("flex items-center gap-3 text-gold", className)}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/45 rtl:bg-gradient-to-l" />
      <KhatamStar className="size-3" />
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/45 rtl:bg-gradient-to-r" />
    </div>
  );
}
