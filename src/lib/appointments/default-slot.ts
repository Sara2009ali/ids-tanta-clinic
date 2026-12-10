/** Earliest and latest default start times offered when booking (local time). */
const DAY_START_HOUR = 9;
const DAY_END_HOUR = 21;

function pad(value: number) {
  return String(value).padStart(2, "0");
}

/**
 * The slot pre-filled in a new appointment: the next 30-minute mark after
 * `now`, in the user's local time. Outside daytime hours it moves to 09:00
 * (today if it's early morning, otherwise tomorrow), so reception never gets
 * a midnight default it could save by mistake.
 *
 * Date and time are both read in local time; mixing a UTC date with a local
 * time used to produce "today at 00:00" (already past) late at night.
 */
export function defaultAppointmentSlot(now: Date = new Date()): { date: string; time: string } {
  const slot = new Date(now);
  const remainder = slot.getMinutes() % 30;
  slot.setMinutes(slot.getMinutes() + (remainder === 0 ? 0 : 30 - remainder), 0, 0);

  const sameDay = slot.toDateString() === now.toDateString();
  if (!sameDay || slot.getHours() >= DAY_END_HOUR) {
    slot.setTime(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, DAY_START_HOUR).getTime());
  } else if (slot.getHours() < DAY_START_HOUR) {
    slot.setHours(DAY_START_HOUR, 0, 0, 0);
  }

  return toLocalDateTimeInputs(slot);
}

/**
 * A Date as the YYYY-MM-DD / HH:MM values of <input type="date|time">, both
 * in local time. (toISOString() gives the UTC date, which is the previous
 * day for local times between midnight and the UTC offset.)
 */
export function toLocalDateTimeInputs(value: Date): { date: string; time: string } {
  return {
    date: `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`,
    time: `${pad(value.getHours())}:${pad(value.getMinutes())}`,
  };
}
