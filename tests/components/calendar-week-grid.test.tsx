import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

import { CalendarWeekGrid } from "@/components/calendar-panel/calendar-week-grid";
import {
  createEventTimeLabeler,
  toDateKey,
  type CalendarEventItem,
  type DayEventBucket,
} from "@/components/project-calendar-panel-utils";

const day = new Date(2026, 0, 5);
const allDayEvent: CalendarEventItem = {
  id: "all-day",
  summary: "All-day event",
  start: "2026-01-05",
  end: "2026-01-06",
  isAllDay: true,
  location: null,
  description: null,
  htmlLink: null,
  status: "confirmed",
  calendarSourceId: "source-1",
  connectionId: "connection-1",
  calendarName: "Primary",
  calendarColor: "#111111",
  accountLabel: "Primary account",
  accountEmail: "primary@example.com",
  writable: true,
};
const timedEvent: CalendarEventItem = {
  id: "timed",
  summary: "Timed event",
  start: "2026-01-05T09:00:00.000Z",
  end: "2026-01-05T10:00:00.000Z",
  isAllDay: false,
  location: null,
  description: null,
  htmlLink: null,
  status: "confirmed",
  calendarSourceId: "source-1",
  connectionId: "connection-1",
  calendarName: "Primary",
  calendarColor: "#111111",
  accountLabel: "Primary account",
  accountEmail: "primary@example.com",
  writable: true,
};
const eventsByDay = new Map<string, DayEventBucket>([
  [toDateKey(day), { allDay: [allDayEvent], timed: [timedEvent] }],
]);

function localTime(value: string) {
  return new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

describe("CalendarWeekGrid time labels", () => {
  test("keeps local times across a DST transition and handles missing or invalid dates", () => {
    const labels = createEventTimeLabeler();
    const start = "2026-03-29T00:45:00Z";
    const end = "2026-03-29T01:15:00Z";
    expect(labels({ ...timedEvent, start, end })).toEqual({
      startLabel: localTime(start),
      rangeLabel: `${localTime(start)} - ${localTime(end)}`,
    });
    for (const missingEnd of [null, "", "invalid"]) {
      expect(labels({ ...timedEvent, start, end: missingEnd })).toEqual({
        startLabel: localTime(start),
        rangeLabel: localTime(start),
      });
    }
    expect(labels({ ...timedEvent, start: "invalid" })).toEqual({
      startLabel: "", rangeLabel: "",
    });
    expect(labels(allDayEvent)).toEqual({ startLabel: "All day", rangeLabel: "All day" });
  });

  test("shares one clock formatter per render across compact and full events", () => {
    const start = new Date(2026, 0, 5, 9).toISOString();
    const briefEnd = new Date(2026, 0, 5, 9, 30).toISOString();
    const longEnd = new Date(2026, 0, 5, 10).toISOString();
    const timed = [
      { ...timedEvent, id: "brief", summary: "Brief", start, end: briefEnd },
      { ...timedEvent, id: "long", summary: "Long", start, end: longEnd },
    ];
    const grid = (
      <CalendarWeekGrid
        canWrite={false}
        weekDays={[day]}
        eventsByDay={new Map([[toDateKey(day), { allDay: [allDayEvent], timed }]])}
        eventsCount={3}
        onOpenEventDetails={vi.fn()}
        onOpenEditEventModal={vi.fn()}
      />
    );
    const clock = vi.spyOn(Intl, "DateTimeFormat");
    let html: string;
    try {
      html = renderToStaticMarkup(grid);
      expect(clock).toHaveBeenCalledTimes(1);
      expect(renderToStaticMarkup(grid)).toBe(html);
      expect(clock).toHaveBeenCalledTimes(2);
    } finally {
      clock.mockRestore();
    }

    const briefRange = `${localTime(start)} - ${localTime(briefEnd)}`;
    const longRange = `${localTime(start)} - ${localTime(longEnd)}`;
    // Both titles and the mobile caption include the range. A compact desktop
    // card shows just the start, while a full one repeats the range.
    expect(html.split(briefRange)).toHaveLength(4);
    expect(html.split(longRange)).toHaveLength(5);
    expect(html).toContain(`>${localTime(start)}<`);
    expect(html).toContain('title="All-day event - All day - Primary (Primary account)"');
  });
});

describe("CalendarWeekGrid write affordances", () => {
  test("hides every mobile and desktop edit control for read-only calendars", () => {
    const result = renderToStaticMarkup(
      <CalendarWeekGrid
        canWrite={false}
        weekDays={[day]}
        eventsByDay={eventsByDay}
        eventsCount={2}
        onOpenEventDetails={vi.fn()}
        onOpenEditEventModal={vi.fn()}
      />
    );

    expect(result).not.toContain('aria-label="Edit calendar event"');
  });

  test("shows edit controls across mobile and desktop layouts when writable", () => {
    const result = renderToStaticMarkup(
      <CalendarWeekGrid
        canWrite
        weekDays={[day]}
        eventsByDay={eventsByDay}
        eventsCount={2}
        onOpenEventDetails={vi.fn()}
        onOpenEditEventModal={vi.fn()}
      />
    );

    expect(result.match(/aria-label="Edit calendar event"/g)).toHaveLength(4);
  });
});
