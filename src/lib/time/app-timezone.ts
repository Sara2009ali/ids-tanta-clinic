/**
 * The wall-clock timezone the whole app runs in, on the server and in tests.
 *
 * Appointment dates and times arrive from forms as plain "2026-12-11" +
 * "10:00" and are turned into instants with `new Date(...)`, working hours
 * are checked with getHours(), and "today" is computed with setHours(0).
 * All of that uses the process's local timezone. Vercel runs in UTC, so
 * without this a 10:00 booking was stored as 10:00 UTC and shown in Cairo
 * as 12:00, and each edit-and-save moved it two more hours.
 *
 * src/instrumentation.ts sets process.env.TZ to this value before the
 * server handles any request. Every current clinic is in Egypt; per-clinic
 * timezones (clinics.timezone) are a later step for the Gulf.
 */
export const APP_TIMEZONE = "Africa/Cairo";
