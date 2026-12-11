import { APP_TIMEZONE } from "@/lib/time/app-timezone";

/**
 * Runs once per server instance, before any request (see
 * node_modules/next/dist/docs/01-app/02-guides/instrumentation.md).
 * Pins the Node process to the clinic timezone; Node re-reads TZ when
 * process.env.TZ is assigned, so every later Date uses Cairo time.
 */
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    process.env.TZ = APP_TIMEZONE;
    console.info(
      `[startup] server timezone pinned to ${process.env.TZ} (UTC offset now ${-new Date().getTimezoneOffset()} min)`,
    );
  }
}
