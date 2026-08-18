import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";
import type { Clock, IdGenerator } from "../lib/dependencies.js";
import { AppError } from "../lib/errors.js";
import { TicketService } from "./tickets.js";

const ticketId = "11111111-1111-4111-8111-111111111111";
const fixedNow = new Date(10_000);
const clock: Clock = { now: () => fixedNow };
const ids: IdGenerator = { generate: () => ticketId };

describe("TicketService", () => {
  it("rejects reversed and zero-length windows with 400 before writing", async () => {
    let writes = 0;
    const prisma = {
      ticket: { create: async () => { writes += 1; throw new Error("unexpected write"); } },
    } as unknown as PrismaClient;
    const service = new TicketService(prisma, clock, ids);

    for (const input of [
      { start_at: 2_000, end_at: 1_000 },
      { start_at: 1_000, end_at: 1_000 },
    ]) {
      await assert.rejects(
        service.create(input),
        (error: unknown) => error instanceof AppError
          && error.statusCode === 400
          && error.code === "invalid_time_range",
      );
    }
    assert.equal(writes, 0);
  });

  it("rejects future ticket times with 400 before writing", async () => {
    let writes = 0;
    const prisma = {
      ticket: { create: async () => { writes += 1; throw new Error("unexpected write"); } },
    } as unknown as PrismaClient;
    const service = new TicketService(prisma, clock, ids);

    await assert.rejects(
      service.create({ start_at: fixedNow.getTime() - 1_000, end_at: fixedNow.getTime() + 1_000 }),
      (error: unknown) => error instanceof AppError
        && error.statusCode === 400
        && error.code === "ticket_in_future",
    );
    assert.equal(writes, 0);
  });

  it("writes application IDs and timestamps and serializes the result", async () => {
    let data: unknown;
    const prisma = {
      ticket: {
        create: async ({ data: input }: { data: unknown }) => {
          data = input;
          return { id: ticketId, startAt: new Date(1_000), endAt: new Date(2_000) };
        },
      },
    } as unknown as PrismaClient;

    const result = await new TicketService(prisma, clock, ids).create({ start_at: 1_000, end_at: 2_000 });

    assert.deepEqual(data, {
      id: ticketId,
      startAt: new Date(1_000),
      endAt: new Date(2_000),
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    assert.deepEqual(result, { id: ticketId, start_at: 1_000, end_at: 2_000 });
  });

  it("returns all agents and exact report intersections", async () => {
    const prisma = {
      ticket: { findUnique: async () => ({ id: ticketId, startAt: new Date(1_000), endAt: new Date(3_000) }) },
      agent: {
        findMany: async () => [{
          id: "agent-1",
          name: "Asha",
          assignments: [{ schedule: {
            id: "schedule-1",
            name: "Shift",
            startAt: new Date(0),
            endAt: new Date(2_000),
          } }],
        }, {
          id: "agent-2",
          name: "Marco",
          assignments: [],
        }],
      },
    } as unknown as PrismaClient;

    const result = await new TicketService(prisma, clock, ids).report(ticketId);

    assert.deepEqual(result.agents.map((agent) => agent.business_milliseconds), [1_000, 0]);
    assert.equal(result.agents[0]?.matched_schedules[0]?.schedule_id, "schedule-1");
  });

  it("rejects invalid IDs before reading", async () => {
    let reads = 0;
    const prisma = {
      ticket: { findUnique: async () => { reads += 1; return null; } },
    } as unknown as PrismaClient;

    await assert.rejects(
      new TicketService(prisma, clock, ids).get("not-a-uuid"),
      (error: unknown) => error instanceof AppError && error.code === "invalid_request",
    );
    assert.equal(reads, 0);
  });
});
