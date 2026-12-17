import { KhatamStar } from "@/components/brand/ornament";
import { cn } from "@/lib/utils";

/** Layers between the two faces that give the coin a visible, milled edge as it turns. */
const EDGE_LAYERS = [-2, -1, 0, 1, 2];

/**
 * A gold medallion in real CSS 3D: two faces engraved with the khatam star on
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
          <KhatamStar className="size-1/2 text-[oklch(0.44_0.09_70)]" />
        </span>
        <span className="coin-face coin-front">
          <KhatamStar filled className="size-1/2 text-[oklch(0.44_0.09_70)]" />
        </span>
      </div>
    </div>
  );
}
