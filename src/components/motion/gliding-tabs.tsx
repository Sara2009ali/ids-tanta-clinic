"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface GlidingTab {
  key: string;
  label: React.ReactNode;
  /** A link tab (navigates); without it the tab is a button that calls onSelect. */
  href?: string;
}

/**
 * Segmented tabs whose emerald thumb glides to the chosen tab. The thumb moves
 * the moment you click, even while a link tab is still loading its page.
 */
export function GlidingTabs({
  tabs,
  activeKey,
  onSelect,
  className,
  ariaLabel,
}: {
  tabs: GlidingTab[];
  activeKey: string;
  onSelect?: (key: string) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const [clicked, setClicked] = useState<{ key: string; whileActive: string } | null>(null);
  const current = clicked && clicked.whileActive === activeKey ? clicked.key : activeKey;
  const rootRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const thumb = thumbRef.current;
    if (!root || !thumb) return;
    const place = () => {
      const active = root.querySelector<HTMLElement>(`[data-tab-key="${CSS.escape(current)}"]`);
      if (!active) return;
      const first = root.dataset.ready !== "1";
      if (first) thumb.style.transition = "none";
      thumb.style.width = `${active.offsetWidth}px`;
      thumb.style.height = `${active.offsetHeight}px`;
      thumb.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
      thumb.style.opacity = "1";
      root.dataset.ready = "1";
      if (first) {
        void thumb.offsetWidth;
        thumb.style.transition = "";
      }
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(root);
    return () => observer.disconnect();
  }, [current, tabs.length]);

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={ariaLabel}
      className={cn("group/glide relative inline-flex w-fit flex-wrap items-center gap-1 rounded-xl bg-muted p-1 ring-1 ring-border/60", className)}
    >
      <span
        ref={thumbRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 rounded-lg opacity-0 shadow-elevation-low ring-1 ring-gold/35 transition-[transform,width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ background: "linear-gradient(160deg, oklch(0.36 0.08 165), oklch(0.27 0.06 167))" }}
      />
      {tabs.map((tab) => {
        const active = tab.key === current;
        const className = cn(
          "relative z-[1] inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring",
          active
            ? "text-[oklch(0.97_0.015_88)] [&_.tab-count]:text-[oklch(0.85_0.1_86)] bg-[oklch(0.33_0.075_165)] group-data-[ready]/glide:bg-transparent"
            : "text-muted-foreground hover:text-foreground",
        );
        const select = () => {
          setClicked({ key: tab.key, whileActive: activeKey });
          onSelect?.(tab.key);
        };
        return tab.href ? (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            data-tab-key={tab.key}
            className={className}
            onClick={select}
          >
            {tab.label}
          </Link>
        ) : (
          <button
            key={tab.key}
            type="button"
            aria-pressed={active}
            data-tab-key={tab.key}
            className={className}
            onClick={select}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
