"use client";

import { useSyncExternalStore } from "react";

/**
 * A shared clock for "live" UI (now-lines, chair timers, the reception clock).
 * One interval for the whole page, ticking every 30 seconds. The server
 * snapshot is 0, meaning "unknown": callers render nothing time-dependent
 * until the browser takes over, so hydration never mismatches.
 */
const TICK_MS = 30_000;
let now = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function tick() {
  now = Date.now();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(tick, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function getSnapshot() {
  if (now === 0) now = Date.now();
  return now;
}

function getServerSnapshot() {
  return 0;
}

/** Milliseconds since epoch, refreshed every 30 s; 0 during server render and hydration. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
