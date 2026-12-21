"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * A card that leans gently toward the pointer in 3D, with a soft gold light
 * following the cursor. Pure CSS transforms (no library). Does nothing on
 * touch screens or when the OS asks for reduced motion.
 */
export function TiltCard({
  children,
  className,
  wrapperClassName,
  maxTilt = 5,
}: {
  children: React.ReactNode;
  className?: string;
  /** On the outer perspective box, e.g. "h-full" inside a grid. */
  wrapperClassName?: string;
  maxTilt?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  function enabled() {
    return (
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: fine)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function onMove(event: React.PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el || !enabled()) return;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    el.style.setProperty("--tilt-x", `${(0.5 - y) * maxTilt * 2}deg`);
    el.style.setProperty("--tilt-y", `${(x - 0.5) * maxTilt * 2}deg`);
    el.style.setProperty("--glare-x", `${x * 100}%`);
    el.style.setProperty("--glare-y", `${y * 100}%`);
    el.style.setProperty("--glare-o", "1");
  }

  function onLeave() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
    el.style.setProperty("--glare-o", "0");
  }

  return (
    <div className={cn("[perspective:1100px]", wrapperClassName)}>
      <div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className={cn(
          "relative transition-transform duration-300 ease-out will-change-transform [transform-style:preserve-3d]",
          "[transform:rotateX(var(--tilt-x,0deg))_rotateY(var(--tilt-y,0deg))]",
          className,
        )}
      >
        {children}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] rounded-[inherit] opacity-[var(--glare-o,0)] transition-opacity duration-300 [background:radial-gradient(420px_circle_at_var(--glare-x,50%)_var(--glare-y,50%),oklch(0.88_0.1_88/0.16),transparent_60%)]"
        />
      </div>
    </div>
  );
}
