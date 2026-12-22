import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Dentra's emblem: the emerald D with the gold molar and ribbon, on a
 * transparent background. Decorative: the name is always written next to it
 * or given to assistive tech by the caller. Served as-is (a small WebP), so it
 * looks the same on every host without an image optimizer.
 */
export function DentraMark({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/dentra-emblem.webp"
      alt=""
      width={256}
      height={256}
      unoptimized
      loading="eager"
      // The hairline gold edge and slight lift keep the emerald D readable on emerald surfaces.
      className={cn(
        "size-8 shrink-0 object-contain [filter:brightness(1.2)_drop-shadow(0_0_0.6px_oklch(0.85_0.1_86/0.9))]",
        className,
      )}
    />
  );
}
