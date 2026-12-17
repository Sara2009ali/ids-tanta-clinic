/**
 * Small, hand-drawn inline SVG illustrations for empty states — line art in
 * the brand's emerald and gold that draws itself in (each stroke has
 * pathLength="1" and the wrapper the `draw-in` class; see globals.css).
 * Theme-aware through currentColor-style utility classes, no images.
 */

type IllustrationProps = { className?: string };

/** Patients: a small cluster of people. */
export function PeopleIllustration({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 120 88" fill="none" className={`draw-in ${className ?? ""}`} aria-hidden="true">
      <circle pathLength="1" cx="60" cy="30" r="16" className="stroke-primary/60" strokeWidth="1.5" />
      <path pathLength="1" d="M32 78c0-15.464 12.536-28 28-28s28 12.536 28 28" className="stroke-primary/60" strokeWidth="1.5" strokeLinecap="round" />
      <circle pathLength="1" cx="22" cy="40" r="11" className="stroke-muted-foreground/40" strokeWidth="1.5" />
      <path pathLength="1" d="M2 80c0-11.046 8.954-20 20-20s20 8.954 20 20" className="stroke-muted-foreground/40" strokeWidth="1.5" strokeLinecap="round" />
      <circle pathLength="1" cx="98" cy="40" r="11" className="stroke-muted-foreground/40" strokeWidth="1.5" />
      <path pathLength="1" d="M78 80c0-11.046 8.954-20 20-20s20 8.954 20 20" className="stroke-muted-foreground/40" strokeWidth="1.5" strokeLinecap="round" />
      <path className="draw-in-fill fill-gold" d="M60 24.5l1.6 3.9 3.9 1.6-3.9 1.6-1.6 3.9-1.6-3.9-3.9-1.6 3.9-1.6z" />
    </svg>
  );
}

/** Invoices/records: a small stack of document cards. */
export function DocumentsIllustration({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 120 88" fill="none" className={`draw-in ${className ?? ""}`} aria-hidden="true">
      <rect pathLength="1" x="14" y="16" width="68" height="56" rx="6" className="stroke-muted-foreground/40" strokeWidth="1.5" />
      <rect pathLength="1" x="30" y="8" width="68" height="56" rx="6" className="fill-card stroke-primary/60" strokeWidth="1.5" />
      <line pathLength="1" x1="42" y1="24" x2="86" y2="24" className="stroke-muted-foreground/40" strokeWidth="1.5" strokeLinecap="round" />
      <line pathLength="1" x1="42" y1="34" x2="78" y2="34" className="stroke-muted-foreground/40" strokeWidth="1.5" strokeLinecap="round" />
      <line pathLength="1" x1="42" y1="44" x2="70" y2="44" className="stroke-muted-foreground/40" strokeWidth="1.5" strokeLinecap="round" />
      <circle pathLength="1" cx="90" cy="58" r="12" className="fill-background stroke-gold" strokeWidth="1.5" />
      <path pathLength="1" d="M85 58l3.5 3.5L96 53" className="stroke-gold" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Inventory/products: two overlapping stock boxes. */
export function BoxesIllustration({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 120 88" fill="none" className={`draw-in ${className ?? ""}`} aria-hidden="true">
      <rect pathLength="1" x="10" y="34" width="52" height="42" rx="6" className="stroke-muted-foreground/40" strokeWidth="1.5" />
      <line pathLength="1" x1="10" y1="50" x2="62" y2="50" className="stroke-muted-foreground/40" strokeWidth="1.5" />
      <line pathLength="1" x1="36" y1="34" x2="36" y2="50" className="stroke-muted-foreground/40" strokeWidth="1.5" />
      <rect pathLength="1" x="52" y="14" width="58" height="46" rx="6" className="fill-card stroke-primary/60" strokeWidth="1.5" />
      <line pathLength="1" x1="52" y1="32" x2="110" y2="32" className="stroke-primary/60" strokeWidth="1.5" />
      <line pathLength="1" x1="81" y1="14" x2="81" y2="32" className="stroke-primary/60" strokeWidth="1.5" />
      <circle className="draw-in-fill fill-gold" cx="81" cy="23" r="3" />
    </svg>
  );
}

/** Schedules: a calendar page with one day ringed in gold. */
export function CalendarIllustration({ className }: IllustrationProps) {
  const dots = [38, 52, 66, 80].flatMap((x) => [44, 56, 68].map((y) => ({ x, y })));
  return (
    <svg viewBox="0 0 120 88" fill="none" className={`draw-in ${className ?? ""}`} aria-hidden="true">
      <rect pathLength="1" x="24" y="14" width="72" height="66" rx="9" className="fill-card stroke-primary/60" strokeWidth="1.5" />
      <line pathLength="1" x1="24" y1="31" x2="96" y2="31" className="stroke-primary/40" strokeWidth="1.5" />
      <path pathLength="1" d="M42 8v12M78 8v12" className="stroke-primary/60" strokeWidth="2" strokeLinecap="round" />
      {dots.map(({ x, y }) =>
        x === 66 && y === 56 ? null : (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" className="draw-in-fill fill-muted-foreground/35" />
        ),
      )}
      <circle pathLength="1" cx="66" cy="56" r="7.5" className="stroke-gold" strokeWidth="1.5" />
      <circle cx="66" cy="56" r="2.2" className="draw-in-fill fill-gold" />
      <g className="draw-in-fill" transform="translate(101 12)">
        <rect x="-4.2" y="-4.2" width="8.4" height="8.4" className="stroke-gold" strokeWidth="1.1" />
        <path d="M0 -6 6 0 0 6 -6 0Z" className="stroke-gold" strokeWidth="1.1" />
      </g>
    </svg>
  );
}

/** Chairs: a dental chair under its lamp. */
export function ChairIllustration({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 120 88" fill="none" className={`draw-in ${className ?? ""}`} aria-hidden="true">
      <path pathLength="1" d="M36 81h52" className="stroke-muted-foreground/40" strokeWidth="1.5" strokeLinecap="round" />
      <path pathLength="1" d="M62 81V66" className="stroke-muted-foreground/50" strokeWidth="3" strokeLinecap="round" />
      <path pathLength="1" d="M33 61h44" className="stroke-primary/70" strokeWidth="7" strokeLinecap="round" />
      <path pathLength="1" d="M78 59 91 33" className="stroke-primary/70" strokeWidth="7" strokeLinecap="round" />
      <path pathLength="1" d="M93 28 96 22" className="stroke-primary/70" strokeWidth="5" strokeLinecap="round" />
      <path pathLength="1" d="M31 63 22 76" className="stroke-primary/70" strokeWidth="6" strokeLinecap="round" />
      <path pathLength="1" d="M106 81V12H74" className="stroke-muted-foreground/50" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path pathLength="1" d="M68 10h12l-2 6h-8z" className="stroke-gold" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M70 19 63 37M78 19 85 37" className="draw-in-fill stroke-gold/60" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="2 3" />
      <path className="draw-in-fill fill-gold" d="M74 42l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3z" />
    </svg>
  );
}

export const EMPTY_STATE_ILLUSTRATIONS = {
  people: PeopleIllustration,
  documents: DocumentsIllustration,
  boxes: BoxesIllustration,
  calendar: CalendarIllustration,
  chair: ChairIllustration,
} as const;

export type EmptyStateIllustrationName = keyof typeof EMPTY_STATE_ILLUSTRATIONS;
