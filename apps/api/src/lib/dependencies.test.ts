import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { systemClock, uuidGenerator } from "./dependencies.js";

describe("runtime dependencies", () => {
  it("provides current dates and UUID IDs", () => {
    const before = Date.now();
    const now = systemClock.now();
    const after = Date.now();

    assert.ok(now.getTime() >= before && now.getTime() <= after);
    assert.match(uuidGenerator.generate(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
