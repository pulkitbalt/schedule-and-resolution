import assert from "node:assert/strict";
import { describe, it } from "node:test";
import Fastify from "fastify";
import { AppError } from "../lib/errors.js";
import type { AgentRoutesService } from "./agents.js";
import { agentRoutes } from "./agents.js";
import type { ScheduleRoutesService } from "./schedules.js";
import { scheduleRoutes } from "./schedules.js";
import type { TicketRoutesService } from "./tickets.js";
import { ticketRoutes } from "./tickets.js";

const scheduleId = "11111111-1111-4111-8111-111111111111";
const ticketId = "22222222-2222-4222-8222-222222222222";
const agentId = "33333333-3333-4333-8333-333333333333";

describe("agent routes", () => {
  it("delegates and wraps the roster", async () => {
    const service: AgentRoutesService = {
      list: async () => [{ id: agentId, assignment_count: 2 }],
    };
    const app = Fastify();
    await app.register(agentRoutes(service), { prefix: "/api" });

    const response = await app.inject({ method: "GET", url: "/api/agents" });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { data: [{ id: agentId, assignment_count: 2 }] });
    await app.close();
  });
});

describe("schedule routes", () => {
  it("parses pagination and filters before delegating", async () => {
    let delegated: unknown;
    const service: ScheduleRoutesService = {
      list: async (input) => { delegated = input; return { items: [], pagination: {} }; },
      get: async () => ({}),
      create: async () => ({ id: scheduleId }),
      update: async () => ({}),
      delete: async () => undefined,
    };
    const app = Fastify();
    await app.register(scheduleRoutes(service), { prefix: "/api" });

    const response = await app.inject({
      method: "GET",
      url: `/api/schedules?page=2&page_size=50&agent_id=${agentId}&start_at_from=1000&end_at_to=2000&include_agents=true`,
    });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(delegated, {
      page: 2,
      pageSize: 50,
      agentId,
      startAtFrom: 1_000,
      endAtTo: 2_000,
      includeAgents: true,
    });
    await app.close();
  });

  it("returns 201 with Location after creation", async () => {
    let delegated: unknown;
    const service: ScheduleRoutesService = {
      list: async () => ({}),
      get: async () => ({}),
      create: async (input) => { delegated = input; return { id: scheduleId, ...input }; },
      update: async () => ({}),
      delete: async () => undefined,
    };
    const app = Fastify();
    await app.register(scheduleRoutes(service), { prefix: "/api" });

    const response = await app.inject({
      method: "POST",
      url: "/api/schedules",
      payload: { name: "  Shift  ", start_at: 1_000, end_at: 2_000, agent_ids: [agentId] },
    });

    assert.equal(response.statusCode, 201);
    assert.equal(response.headers.location, `/api/schedules/${scheduleId}`);
    assert.deepEqual(delegated, { name: "Shift", start_at: 1_000, end_at: 2_000, agent_ids: [agentId] });
    await app.close();
  });

  it("supports get, update, and no-content delete statuses", async () => {
    const calls: string[] = [];
    const service: ScheduleRoutesService = {
      list: async () => ({}),
      get: async (id) => { calls.push(`get:${id}`); return { id }; },
      create: async () => ({ id: scheduleId }),
      update: async (id) => { calls.push(`update:${id}`); return { id }; },
      delete: async (id) => { calls.push(`delete:${id}`); },
    };
    const app = Fastify();
    await app.register(scheduleRoutes(service), { prefix: "/api" });
    const payload = { name: "Shift", start_at: 1_000, end_at: 2_000, agent_ids: [agentId] };

    assert.equal((await app.inject({ method: "GET", url: `/api/schedules/${scheduleId}` })).statusCode, 200);
    assert.equal((await app.inject({ method: "PUT", url: `/api/schedules/${scheduleId}`, payload })).statusCode, 200);
    assert.equal((await app.inject({ method: "DELETE", url: `/api/schedules/${scheduleId}` })).statusCode, 204);
    assert.deepEqual(calls, [`get:${scheduleId}`, `update:${scheduleId}`, `delete:${scheduleId}`]);
    await app.close();
  });
});

describe("ticket routes", () => {
  it("sets Location and delegates stored ticket reports", async () => {
    const calls: string[] = [];
    const service: TicketRoutesService = {
      create: async (input) => ({ id: ticketId, ...input }),
      get: async (id) => { calls.push(`get:${id}`); return { id }; },
      report: async (id) => { calls.push(`report:${id}`); return { ticket: { id }, agents: [] }; },
    };
    const app = Fastify();
    await app.register(ticketRoutes(service), { prefix: "/api" });

    const created = await app.inject({
      method: "POST",
      url: "/api/tickets",
      payload: { start_at: 1_000, end_at: 2_000 },
    });
    const fetched = await app.inject({ method: "GET", url: `/api/tickets/${ticketId}` });
    const report = await app.inject({ method: "GET", url: `/api/tickets/${ticketId}/resolution-time` });

    assert.equal(created.statusCode, 201);
    assert.equal(created.headers.location, `/api/tickets/${ticketId}`);
    assert.equal(fetched.statusCode, 200);
    assert.deepEqual(report.json(), { data: { ticket: { id: ticketId }, agents: [] } });
    assert.deepEqual(calls, [`get:${ticketId}`, `report:${ticketId}`]);
    await app.close();
  });

  it("rejects reversed and zero-length ranges with 400 before delegation", async () => {
    let calls = 0;
    const service: TicketRoutesService = {
      create: async () => { calls += 1; return { id: ticketId }; },
      get: async () => ({}),
      report: async () => ({}),
    };
    const app = Fastify();
    app.setErrorHandler((error, _request, reply) => {
      const appError = error as AppError;
      return reply.code(appError.statusCode).send({ error: { code: appError.code, message: appError.message } });
    });
    await app.register(ticketRoutes(service), { prefix: "/api" });

    for (const payload of [
      { start_at: 2_000, end_at: 1_000 },
      { start_at: 1_000, end_at: 1_000 },
    ]) {
      const response = await app.inject({ method: "POST", url: "/api/tickets", payload });
      assert.equal(response.statusCode, 400);
      assert.equal(response.json().error.code, "invalid_time_range");
    }
    assert.equal(calls, 0);
    await app.close();
  });
});
