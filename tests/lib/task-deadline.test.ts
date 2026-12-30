import { describe, expect, test, vi } from "vitest";

import {
  addCalendarDaysToDateString,
  formatTaskDeadlineDate,
  formatTaskDeadlineForDisplay,
  getLocalCalendarDateString,
  getTaskDeadlineDayDelta,
  getTaskDeadlineUrgency,
  parseTaskDeadlineDate,
} from "@/lib/task-deadline";

describe("task-deadline helpers", () => {
  test("parses and formats valid date-only deadlines", () => {
    const parsed = parseTaskDeadlineDate("2026-04-24");

    expect(parsed).toBeInstanceOf(Date);
    expect(parsed?.toISOString()).toBe("2026-04-24T00:00:00.000Z");
    expect(formatTaskDeadlineDate(parsed)).toBe("2026-04-24");
  });

  test("rejects invalid date-only deadlines", () => {
    expect(parseTaskDeadlineDate("2026-02-30")).toBeNull();
    expect(formatTaskDeadlineDate("not-a-date")).toBeNull();
  });

  test("uses the local calendar day when building comparison strings", () => {
    expect(getLocalCalendarDateString(new Date(2026, 3, 20, 23, 45, 0))).toBe(
      "2026-04-20"
    );
  });

  test("computes task deadline deltas in whole calendar days", () => {
    const now = new Date(2026, 3, 20, 12, 0, 0);

    expect(getTaskDeadlineDayDelta("2026-04-20", now)).toBe(0);
    expect(getTaskDeadlineDayDelta("2026-04-22", now)).toBe(2);
    expect(getTaskDeadlineDayDelta("2026-04-18", now)).toBe(-2);
  });

  test("adds calendar days to date-only strings across month boundaries", () => {
    expect(addCalendarDaysToDateString("2026-05-29", 3)).toBe("2026-06-01");
    expect(addCalendarDaysToDateString("2026-02-30", 3)).toBeNull();
  });

  test("classifies urgency for active tasks only", () => {
    const now = new Date(2026, 3, 20, 12, 0, 0);

    expect(
      getTaskDeadlineUrgency({
        deadlineDate: "2026-04-18",
        status: "In Progress",
        archivedAt: null,
        now,
      })
    ).toBe("overdue");
    expect(
      getTaskDeadlineUrgency({
        deadlineDate: "2026-04-22",
        status: "Blocked",
        archivedAt: null,
        now,
      })
    ).toBe("soon");
    expect(
      getTaskDeadlineUrgency({
        deadlineDate: "2026-04-29",
        status: "Backlog",
        archivedAt: null,
        now,
      })
    ).toBe("none");
    expect(
      getTaskDeadlineUrgency({
        deadlineDate: "2026-04-18",
        status: "Done",
        archivedAt: null,
        now,
      })
    ).toBe("none");
  });

  test("formats stored deadlines for display", () => {
    expect(formatTaskDeadlineForDisplay("2026-04-24", "en-US")).toBe("Apr 24, 2026");
  });

  test("reuses a formatter across dates without mixing locales or days", () => {
    const dates = ["2024-02-29", "2024-03-01"];
    for (const locale of ["ja-JP", undefined, "en-US", "ja-JP"]) {
      const expected = new Intl.DateTimeFormat(locale, {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      });
      const constructor = vi.spyOn(Intl, "DateTimeFormat");
      try {
        for (const date of dates) {
          expect(formatTaskDeadlineForDisplay(date, locale)).toBe(
            expected.format(new Date(date))
          );
        }
        expect(constructor).toHaveBeenCalledTimes(1);
      } finally {
        constructor.mockRestore();
      }
    }
  });

  test("rechecks the default locale between synchronous batches", async () => {
    const Original = Intl.DateTimeFormat;
    let defaultLocale = "en-US";
    const constructor = vi.spyOn(Intl, "DateTimeFormat").mockImplementation(
      function (locale, options) {
        return new Original(locale ?? defaultLocale, options);
      }
    );
    try {
      expect(formatTaskDeadlineForDisplay("2024-02-29")).toBe("Feb 29, 2024");
      expect(formatTaskDeadlineForDisplay("2024-03-01")).toBe("Mar 1, 2024");
      expect(constructor).toHaveBeenCalledTimes(1);
      await Promise.resolve();
      defaultLocale = "fr-FR";
      expect(formatTaskDeadlineForDisplay("2024-02-29")).toBe("29 févr. 2024");
      expect(constructor).toHaveBeenCalledTimes(2);
    } finally {
      constructor.mockRestore();
    }
  });

  test("validates the date before the locale and recovers after a locale error", () => {
    expect(formatTaskDeadlineForDisplay("2026-02-30", "bad_locale")).toBe("2026-02-30");
    expect(() => formatTaskDeadlineForDisplay("2026-04-24", "bad_locale")).toThrow(RangeError);
    expect(formatTaskDeadlineForDisplay("2026-04-24", "en-US")).toBe("Apr 24, 2026");
  });
});
