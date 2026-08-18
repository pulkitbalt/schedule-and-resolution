import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { timeRangeSchema, unixMillisecondsSchema } from "../schemas/common.js";
import { AppError } from "./errors.js";
import { parseInput } from "./validation.js";

describe("timestamp validation", () => {
  it("accepts integer Unix milliseconds", () => {
    assert.equal(parseInput(unixMillisecondsSchema, 1_786_960_800_000), 1_786_960_800_000);
  });

  it("rejects safe integers outside the JavaScript Date range", () => {
    assert.throws(
      () => parseInput(unixMillisecondsSchema, Number.MAX_SAFE_INTEGER),
      (error: unknown) => error instanceof AppError && error.code === "invalid_request",
    );
  });

  it("returns invalid_time_range when end is not after start", () => {
    assert.throws(
      () => parseInput(timeRangeSchema, { start_at: 1000, end_at: 1000 }),
      (error: unknown) => error instanceof AppError && error.statusCode === 422 && error.code === "invalid_time_range",
    );
  });
});
