import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError, notFound } from "./errors.js";

describe("application errors", () => {
  it("creates stable resource-specific not-found errors", () => {
    const error = notFound("ticket");

    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 404);
    assert.equal(error.code, "ticket_not_found");
    assert.equal(error.message, "Ticket not found");
  });
});
