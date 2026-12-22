"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, MessageCircle, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTx } from "@/components/locale-provider";
import { DennyPointer } from "@/components/assistant/denny-pointer";
import { getTodayAppointmentCount } from "@/lib/assistant/actions";
import { guidesFor, todayLine, type DennyTarget, type GuideStep } from "@/lib/assistant/guides";
import { cn } from "@/lib/utils";

type Pose = "face" | "welcoming" | "alert" | "success" | "supportive" | "guiding";
type Pointer = { target: DennyTarget; text: string };

const FIRST_OPEN_DELAY_MS = 1_200;
const DAILY_LINE_MS = 9_000;

/** Browser storage can be blocked (private windows, strict settings); Denny then stays quiet instead of repeating himself. */
function remember(key: string, value: string): string | null | undefined {
  try {
    const previous = window.localStorage.getItem(key);
    window.localStorage.setItem(key, value);
    return previous;
  } catch {
    return undefined;
  }
}

function DennyImage({ pose, size, className }: { pose: Pose; size: number; className?: string }) {
  return (
    <Image
      src={`/brand/denny/${pose}.webp`}
      alt=""
      width={size}
      height={size}
      unoptimized
      className={cn("shrink-0 rounded-full ring-1 ring-gold/60", className)}
    />
  );
}

/**
 * Denny, the in-app helper: a small button in the corner with step-by-step
 * guides. He opens by himself once per person on this browser, to introduce
 * himself; after that he says one line a day about today's schedule and
 * otherwise waits to be asked. No AI and no patient data are involved.
 */
export function Denny({
  staffId,
  permissions,
  supportNumber,
}: {
  staffId: string;
  permissions: string[];
  supportNumber: string | null;
}) {
  const tx = useTx();
  const router = useRouter();
  const pathname = usePathname();
  const guides = useMemo(() => guidesFor(permissions), [permissions]);

  const [open, setOpen] = useState(false);
  const [intro, setIntro] = useState(false);
  const [guideId, setGuideId] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [today, setToday] = useState<number | null>(null);
  const [dailyLine, setDailyLine] = useState(false);
  const [pointer, setPointer] = useState<Pointer | null>(null);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pointerDone = useCallback((pressed: boolean) => {
    setPointer(null);
    // Using the control finishes that step, so Denny is on the next one when he's opened again.
    if (pressed) setStep((value) => value + 1);
  }, []);

  const guide = guides.find((g) => g.id === guideId) ?? null;
  const finished = guide !== null && step >= guide.steps.length;
  const current: GuideStep | null = guide && !finished ? guide.steps[step] : null;

  useEffect(() => {
    let cancelled = false;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const start = setTimeout(async () => {
      const day = new Date().toLocaleDateString("en-CA");
      const lastDay = remember(`dentra-denny:${staffId}`, day);
      if (lastDay === undefined || lastDay === day) return;
      if (lastDay === null) {
        setIntro(true);
        setOpen(true);
      }
      const count = await getTodayAppointmentCount().catch(() => null);
      if (cancelled) return;
      setToday(count);
      if (lastDay !== null && count) {
        setDailyLine(true);
        hide = setTimeout(() => setDailyLine(false), DAILY_LINE_MS);
      }
    }, FIRST_OPEN_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(start);
      clearTimeout(hide);
    };
  }, [staffId]);

  function show() {
    setOpen(true);
    setDailyLine(false);
    setPointer(null);
    getTodayAppointmentCount().then(setToday, () => {});
    requestAnimationFrame(() => panelRef.current?.focus());
  }

  function close() {
    setOpen(false);
    setIntro(false);
    buttonRef.current?.focus();
  }

  function backToList() {
    setGuideId(null);
    setStep(0);
  }

  function showMe({ href, target, text }: GuideStep) {
    if (!href) return;
    setOpen(false);
    setIntro(false);
    setPointer(target ? { target, text: tx(text) } : null);
    if (pathname !== href) router.push(href);
  }

  const greeting = intro
    ? tx("Hi, I'm Denny. I can walk you through Dentra step by step, and I'm always in this corner.")
    : today !== null
      ? tx(todayLine(today), { count: today })
      : tx("What would you like to do?");

  return (
    <>
      {pointer && <DennyPointer key={pointer.target} target={pointer.target} text={pointer.text} onDone={pointerDone} />}

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={tx("Denny, your Dentra helper")}
          tabIndex={-1}
          onKeyDown={(event) => event.key === "Escape" && close()}
          className="royal-rise fixed end-4 bottom-22 z-40 flex max-h-[min(34rem,calc(100svh-7rem))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl bg-popover text-sm text-popover-foreground shadow-elevation-high ring-1 ring-gold/35 outline-none"
        >
          <div className="flex items-center gap-3 border-b border-border/70 p-4">
            {guide ? (
              <Button variant="ghost" size="icon-sm" onClick={backToList} aria-label={tx("Back to all guides")}>
                <ArrowLeft className="size-4 rtl:rotate-180" />
              </Button>
            ) : (
              <DennyImage pose={intro ? "welcoming" : today ? "alert" : "welcoming"} size={64} />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-heading text-base font-medium text-gold-text">{guide ? tx(guide.title) : "Denny"}</p>
              {!guide && <p className="leading-relaxed text-muted-foreground">{greeting}</p>}
            </div>
            <Button variant="ghost" size="icon-sm" onClick={close} aria-label={tx("Close Denny")} className="self-start">
              <XIcon className="size-4" />
            </Button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {current && guide && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <DennyImage pose="guiding" size={72} />
                  <div className="space-y-1" aria-live="polite">
                    <p className="text-xs text-muted-foreground">
                      {tx("Step {step} of {total}", { step: step + 1, total: guide.steps.length })}
                    </p>
                    <p className="leading-relaxed">{tx(current.text)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {step > 0 && (
                    <Button variant="ghost" size="sm" onClick={() => setStep(step - 1)}>
                      {tx("Back")}
                    </Button>
                  )}
                  <div className="ms-auto flex gap-2">
                    {current.href && (
                      <Button variant="outline" size="sm" onClick={() => showMe(current)}>
                        {tx("Show me")}
                      </Button>
                    )}
                    <Button size="sm" onClick={() => setStep(step + 1)}>
                      {step === guide.steps.length - 1 ? tx("Finish") : tx("Next")}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {finished && (
              <div className="flex flex-col items-center gap-3 text-center">
                <DennyImage pose="success" size={112} />
                <p>{tx("That's all the steps. You're ready to go.")}</p>
                <Button size="sm" variant="outline" onClick={backToList}>
                  {tx("Back to all guides")}
                </Button>
              </div>
            )}

            {!guide &&
              (guides.length > 0 ? (
                <ul className="-mx-2">
                  {guides.map((g) => (
                    <li key={g.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setGuideId(g.id);
                          setStep(0);
                          setIntro(false);
                        }}
                        className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-2 text-start outline-none hover:bg-gold/10 focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="flex-1">{tx(g.title)}</span>
                        <ChevronRight className="size-4 text-gold-text rtl:rotate-180" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">
                  {tx("I don't have guides for your role yet. Ask your clinic's admin if you need access to a page.")}
                </p>
              ))}
          </div>

          {supportNumber && (
            <a
              href={`https://wa.me/${supportNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 border-t border-border/70 px-4 py-3 outline-none hover:bg-gold/10 focus-visible:bg-gold/10"
            >
              <DennyImage pose="supportive" size={36} />
              <span className="flex-1">{tx("Still stuck? Message Dentra support")}</span>
              <MessageCircle className="size-4 text-gold-text" />
            </a>
          )}
        </div>
      )}

      {dailyLine && !open && today !== null && (
        <button
          type="button"
          onClick={show}
          className="royal-rise fixed end-22 bottom-6 z-40 max-w-[calc(100vw-7rem)] rounded-2xl bg-popover px-4 py-3 text-start text-sm text-popover-foreground shadow-elevation-high ring-1 ring-gold/35"
        >
          {tx(todayLine(today), { count: today })}
        </button>
      )}

      <button
        ref={buttonRef}
        type="button"
        onClick={open ? close : show}
        aria-expanded={open}
        aria-label={open ? tx("Close Denny") : tx("Ask Denny for help")}
        className="fixed end-4 bottom-4 z-40 rounded-full shadow-elevation-high outline-none transition-transform hover:scale-105 focus-visible:ring-4 focus-visible:ring-ring print:hidden"
      >
        <DennyImage pose="face" size={56} className="ring-2 ring-gold" />
      </button>
    </>
  );
}
