import { cn } from "@/lib/utils";

/** Layers between the two faces that give the coin a visible, milled edge as it turns. */
const EDGE_LAYERS = [-2, -1, 0, 1, 2];

/**
 * A gold medallion in real CSS 3D: two faces with a raised tooth on
 * a milled edge, swaying slowly while a light passes over it. Decorative only;
 * the styles live in globals.css (".royal-coin").
 */
export function RoyalCoin({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("royal-coin-stage size-16 shrink-0", className)}>
      <div className="royal-coin size-full">
        {EDGE_LAYERS.map((z) => (
          <span key={z} className="coin-edge" style={{ "--z": `${z}px` } as React.CSSProperties} />
        ))}
        <span className="coin-face coin-back">
          <RaisedTooth id="coin-tooth-back" />
        </span>
        <span className="coin-face coin-front">
          <RaisedTooth id="coin-tooth-front" />
        </span>
      </div>
    </div>
  );
}

const TOOTH =
  "M12 5.4C10.4 4.2 8.6 3.4 6.9 3.9 4.6 4.6 3.6 6.9 4 9.5c.3 2 1.2 3.3 1.6 5.2.4 2 .5 5.9 2.3 5.9 1.9 0 1.6-5.6 4.1-5.6s2.2 5.6 4.1 5.6c1.8 0 1.9-3.9 2.3-5.9.4-1.9 1.3-3.2 1.6-5.2.4-2.6-.6-4.9-2.9-5.6-1.7-.5-3.5.3-5.1 1.5Z";

/** A tooth raised from the coin in the same polished gold: lit from the top left, with a soft shadow at the lower right. */
function RaisedTooth({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[60%] overflow-visible">
      <defs>
        <linearGradient id={id} x1="0.1" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="oklch(0.98 0.05 95)" />
          <stop offset="0.35" stopColor="oklch(0.89 0.11 90)" />
          <stop offset="0.7" stopColor="oklch(0.78 0.125 82)" />
          <stop offset="1" stopColor="oklch(0.7 0.12 77)" />
        </linearGradient>
      </defs>
      <path d={TOOTH} transform="translate(0.7 0.9)" fill="oklch(0.5 0.1 70 / 0.55)" />
      <path d={TOOTH} fill={`url(#${id})`} stroke="oklch(0.62 0.115 75)" strokeWidth="0.6" strokeLinejoin="round" />
      <path
        d="M7.3 5.9c-1.3.5-1.8 2-1.5 3.8"
        fill="none"
        stroke="oklch(1 0 0 / 0.9)"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}
