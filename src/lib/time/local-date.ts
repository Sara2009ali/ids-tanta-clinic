function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * A Date's calendar day as YYYY-MM-DD in local time (Cairo on the server,
 * see app-timezone.ts; the user's own timezone in the browser).
 *
 * Use this instead of `date.toISOString().slice(0, 10)`, which gives the
 * UTC day: between midnight and 02:00/03:00 in Egypt that is still
 * "yesterday".
 */
export function localIsoDate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
