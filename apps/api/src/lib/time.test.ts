import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dateToUnixMilliseconds, scheduleStatus, unixMillisecondsToDate } from "./time.js";

describe("time utilities", () => {
  it("round-trips Unix milliseconds without timezone drift", () => {
    const milliseconds = 1_786_960_800_123;
    assert.equal(dateToUnixMilliseconds(unixMillisecondsToDate(milliseconds)), milliseconds);
  });

  it("derives each half-open schedule status", () => {
    const start = new Date(1_000);
    const end = new Date(2_000);
    assert.equal(scheduleStatus(start, end, new Date(999)), "upcoming");
    assert.equal(scheduleStatus(start, end, new Date(1_000)), "active");
    assert.equal(scheduleStatus(start, end, new Date(2_000)), "completed");
  });
});
