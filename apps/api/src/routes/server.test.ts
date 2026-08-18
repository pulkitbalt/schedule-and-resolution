import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";
import { AppError } from "../lib/errors.js";
import type { AgentRoutesService } from "./agents.js";
import type { ScheduleRoutesService } from "./schedules.js";
import type { TicketRoutesService } from "./tickets.js";
import { buildApp } from "../server.js";

const schedules: ScheduleRoutesService = {
  list: async () => ({}),
  get: async () => ({}),
  create: async () => ({ id: "11111111-1111-4111-8111-111111111111" }),
  update: async () => ({}),
  delete: async () => undefined,
};
const tickets: TicketRoutesService = {
  create: async () => ({ id: "22222222-2222-4222-8222-222222222222" }),
  get: async () => ({}),
  report: async () => ({}),
};

function fakePrisma(onQuery?: () => void): PrismaClient {
  return {
    $queryRaw: async () => { onQuery?.(); return [{ "?column?": 1 }]; },
    $disconnect: async () => undefined,
  } as unknown as PrismaClient;
}

describe("buildApp", () => {
  it("runs the database health query and returns the health envelope", async () => {
    let queries = 0;
    const agents: AgentRoutesService = { list: async () => [] };
    const app = buildApp({ prisma: fakePrisma(() => { queries += 1; }), services: { agents, schedules, tickets } });

    const response = await app.inject({ method: "GET", url: "/api/healthz" });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { data: { status: "ok" } });
    assert.equal(queries, 1);
    await app.close();
  });

  it("normalizes route-not-found and malformed JSON errors", async () => {
    const agents: AgentRoutesService = { list: async () => [] };
    const app = buildApp({ prisma: fakePrisma(), services: { agents, schedules, tickets } });

    const missing = await app.inject({ method: "GET", url: "/api/missing" });
    const malformed = await app.inject({
      method: "POST",
      url: "/api/tickets",
      headers: { "content-type": "application/json" },
      payload: "{",
    });

    assert.equal(missing.statusCode, 404);
    assert.deepEqual(missing.json(), { error: { code: "route_not_found", message: "Route not found" } });
    assert.equal(malformed.statusCode, 400);
    assert.deepEqual(malformed.json(), { error: { code: "invalid_request", message: "Request validation failed" } });
    await app.close();
  });

  it("preserves known client details and hides unexpected server errors", async () => {
    let failure: Error = new AppError(409, "schedule_overlap", "Overlap", { conflicts: ["schedule-1"] });
    const agents: AgentRoutesService = { list: async () => { throw failure; } };
    const app = buildApp({ prisma: fakePrisma(), services: { agents, schedules, tickets } });

    const known = await app.inject({ method: "GET", url: "/api/agents" });
    failure = new Error("database secret");
    const unexpected = await app.inject({ method: "GET", url: "/api/agents" });

    assert.equal(known.statusCode, 409);
    assert.deepEqual(known.json(), {
      error: { code: "schedule_overlap", message: "Overlap", details: { conflicts: ["schedule-1"] } },
    });
    assert.equal(unexpected.statusCode, 500);
    assert.deepEqual(unexpected.json(), {
      error: { code: "internal_error", message: "An unexpected error occurred" },
    });
    assert.doesNotMatch(unexpected.body, /database secret/);
    await app.close();
  });
});
