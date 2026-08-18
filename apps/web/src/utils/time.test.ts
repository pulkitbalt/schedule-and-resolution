import { describe, expect, it } from "vitest";
import {
  formatDateTime,
  formatDuration,
  parseDateTimeInput,
  toDateTimeInput,
  validateTimeRange,
} from "./time";

describe("user timezone helpers", () => {
  it("parses datetime-local text in the supplied IANA timezone", () => {
    expect(parseDateTimeInput("2026-08-17T10:30", "America/New_York"))
      .toBe(Date.UTC(2026, 7, 17, 14, 30));
  });

  it("round-trips an instant through a user-timezone input", () => {
    const value = Date.UTC(2026, 11, 3, 7, 5);
    const timeZone = "America/New_York";
    expect(parseDateTimeInput(toDateTimeInput(value, timeZone), timeZone)).toBe(value);
  });

  it("formats an instant in the supplied timezone", () => {
    expect(formatDateTime(Date.UTC(2026, 7, 17, 10), "Asia/Kolkata"))
      .toBe("17 Aug 2026, 15:30");
  });

  it("rejects a local time skipped by a daylight-saving transition", () => {
    expect(parseDateTimeInput("2026-03-08T02:30", "America/New_York")).toBeNaN();
  });

  it("rejects a non-increasing range", () => {
    expect(validateTimeRange("2026-08-17T10:30", "2026-08-17T10:30"))
      .toBe("End time must be later than start time.");
  });
});

describe("duration formatting", () => {
  it.each([
    [0, "0s"],
    [65_000, "1m 5s"],
    [7_380_000, "2h 3m"],
  ])("formats %i exact milliseconds", (value, expected) => {
    expect(formatDuration(value)).toBe(expected);
  });
});
