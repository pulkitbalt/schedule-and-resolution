import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateBusinessMilliseconds, type AgentSchedules } from "./report.js";

const hour = 3_600_000;

function agent(schedules: Array<[number, number]>): AgentSchedules {
  return {
    agentId: "agent-1",
    agentName: "Asha",
    schedules: schedules.map(([startMs, endMs], index) => ({
      scheduleId: `schedule-${index}`,
      scheduleName: `Shift ${index}`,
      startMs,
      endMs,
    })),
  };
}

describe("calculateBusinessMilliseconds", () => {
  it("returns zero for agents without an intersecting schedule", () => {
    const [result] = calculateBusinessMilliseconds({
      ticketStartMs: 2 * hour,
      ticketEndMs: 3 * hour,
      agentSchedules: [agent([[0, hour]])],
    });
    assert.equal(result?.business_milliseconds, 0);
    assert.deepEqual(result?.matched_schedules, []);
  });

  it("clips schedules to both ticket boundaries", () => {
    const [result] = calculateBusinessMilliseconds({
      ticketStartMs: hour,
      ticketEndMs: 3 * hour,
      agentSchedules: [agent([[0, 2 * hour], [2 * hour, 4 * hour]])],
    });
    assert.equal(result?.business_milliseconds, 2 * hour);
    assert.equal(result?.matched_schedules.length, 2);
  });

  it("supports adjacent schedules without double counting", () => {
    const [result] = calculateBusinessMilliseconds({
      ticketStartMs: 0,
      ticketEndMs: 2 * hour,
      agentSchedules: [agent([[0, hour], [hour, 2 * hour]])],
    });
    assert.equal(result?.business_milliseconds, 2 * hour);
  });

  it("defensively merges overlapping stored schedules", () => {
    const [result] = calculateBusinessMilliseconds({
      ticketStartMs: 0,
      ticketEndMs: 4 * hour,
      agentSchedules: [agent([[0, 3 * hour], [hour, 4 * hour]])],
    });
    assert.equal(result?.business_milliseconds, 4 * hour);
    assert.equal(result?.matched_schedules.length, 2);
  });

  it("returns every agent with independent totals", () => {
    const results = calculateBusinessMilliseconds({
      ticketStartMs: 0,
      ticketEndMs: 2 * hour,
      agentSchedules: [agent([[0, hour]]), { ...agent([]), agentId: "agent-2", agentName: "Marco" }],
    });
    assert.deepEqual(results.map((result) => result.business_milliseconds), [hour, 0]);
  });
});
