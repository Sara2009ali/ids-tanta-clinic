import { GlidingTabs } from "@/components/motion/gliding-tabs";
import { buildCalendarHref } from "@/components/appointments/calendar-query-params";
import { toDateParam, type CalendarView } from "@/lib/appointments/calendar-dates";

const VIEWS: CalendarView[] = ["day", "week", "month"];

/** Day/Week/Month switcher. Pure links — the current date carries over, only `view` changes. */
export function CalendarViewSwitcher({
  view,
  anchor,
  viewLabels,
}: {
  view: CalendarView;
  anchor: Date;
  /** Defaults to English — pass the translated labels from the (localized) caller page. */
  viewLabels?: Record<CalendarView, string>;
}) {
  const date = toDateParam(anchor);
  const labels = viewLabels ?? { day: "Day", week: "Week", month: "Month" };

  return (
    <GlidingTabs
      activeKey={view}
      tabs={VIEWS.map((candidate) => ({
        key: candidate,
        label: labels[candidate],
        href: buildCalendarHref({}, { view: candidate, date }),
      }))}
    />
  );
}
