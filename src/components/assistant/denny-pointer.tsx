"use client";

import { useEffect, useState } from "react";
import { XIcon } from "lucide-react";
import { useTx } from "@/components/locale-provider";
import type { DennyTarget } from "@/lib/assistant/guides";

/** Pages load their data before the control appears, so keep looking for a while. */
const FIND_TIMEOUT_MS = 12_000;
const PAD = 6;
const TIP_WIDTH = 280;

function visibleTarget(target: DennyTarget): HTMLElement | null {
  const matches = document.querySelectorAll<HTMLElement>(`[data-denny="${target}"]`);
  return [...matches].find((el) => el.getClientRects().length > 0) ?? null;
}

/** Rings the control a guide step talks about and says what to do there. Pressing the control, Escape or the X ends it. */
export function DennyPointer({
  target,
  text,
  onDone,
}: {
  target: DennyTarget;
  text: string;
  /** `pressed` is true when the person used the control, false when the tip was dismissed or the control never appeared. */
  onDone: (pressed: boolean) => void;
}) {
  const tx = useTx();
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  useEffect(() => {
    let frame = 0;
    let element: HTMLElement | null = null;
    const startedAt = performance.now();

    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onDone(false);
    const onPress = (event: Event) => {
      if (element && event.target instanceof Node && element.contains(event.target)) onDone(true);
    };

    function follow() {
      if (!element?.isConnected) {
        element = visibleTarget(target);
        element?.scrollIntoView({ block: "center" });
      }
      if (element) {
        const box = element.getBoundingClientRect();
        setRect((prev) =>
          prev && prev.top === box.top && prev.left === box.left && prev.width === box.width && prev.height === box.height
            ? prev
            : { top: box.top, left: box.left, width: box.width, height: box.height },
        );
      } else if (performance.now() - startedAt > FIND_TIMEOUT_MS) {
        onDone(false);
        return;
      }
      frame = requestAnimationFrame(follow);
    }

    frame = requestAnimationFrame(follow);
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onPress, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onPress, true);
    };
  }, [target, onDone]);

  if (!rect) return null;

  const below = rect.top + rect.height + 130 < window.innerHeight;
  const centered = rect.left + rect.width / 2 - TIP_WIDTH / 2;
  const left = Math.max(12, Math.min(centered, window.innerWidth - TIP_WIDTH - 12));

  return (
    <>
      <div
        aria-hidden="true"
        className="denny-ring pointer-events-none fixed z-40 rounded-xl ring-2 ring-gold"
        style={{ top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }}
      />
      <div
        role="status"
        className="fixed z-40 flex items-start gap-2 rounded-xl bg-popover p-3 text-sm text-popover-foreground shadow-elevation-high ring-1 ring-gold/40"
        style={{
          width: TIP_WIDTH,
          left,
          ...(below ? { top: rect.top + rect.height + PAD + 10 } : { bottom: window.innerHeight - rect.top + PAD + 10 }),
        }}
      >
        <p className="flex-1 leading-relaxed">{text}</p>
        <button
          type="button"
          onClick={() => onDone(false)}
          aria-label={tx("Hide this tip")}
          className="-m-1 rounded-md p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <XIcon className="size-4" />
        </button>
      </div>
    </>
  );
}
