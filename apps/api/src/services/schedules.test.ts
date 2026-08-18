import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Prisma, type PrismaClient } from "@prisma/client";
import type { Clock, IdGenerator } from "../lib/dependencies.js";
import { AppError } from "../lib/errors.js";
import { ScheduleService } from "./schedules.js";

const agentId = "11111111-1111-4111-8111-111111111111";
const clock: Clock = { now: () => new Date(0) };
const ids: IdGenerator = { generate: () => "22222222-2222-4222-8222-222222222222" };

describe("ScheduleService", () => {
  it("rejects a zero-length schedule before opening a transaction", async () => {
    let transactions = 0;
    const prisma = {
      $transaction: async () => { transactions += 1; },
    } as unknown as PrismaClient;

    await assert.rejects(
      new ScheduleService(prisma, clock, ids).create({
        name: "Zero length",
        start_at: 2_000,
        end_at: 2_000,
        agent_ids: [agentId],
      }),
      (error: unknown) => error instanceof AppError && error.code === "invalid_time_range",
    );
    assert.equal(transactions, 0);
  });

  it("rejects invalid domain input before opening a transaction", async () => {
    let transactions = 0;
    const prisma = {
      $transaction: async () => { transactions += 1; },
    } as unknown as PrismaClient;
    const service = new ScheduleService(prisma, clock, ids);

    await assert.rejects(
      service.create({ name: " ", start_at: 2_000, end_at: 1_000, agent_ids: ["bad-id"] }),
      (error: unknown) => error instanceof AppError && error.code === "invalid_time_range",
    );
    assert.equal(transactions, 0);
  });

  it("delegates pagination, filters, sorting, and inclusion", async () => {
    let countQuery: unknown;
    let listQuery: unknown;
    const prisma = {
      agent: { findUnique: async () => ({ id: agentId }) },
      schedule: {
        count: (input: unknown) => { countQuery = input; return Promise.resolve(1); },
        findMany: (input: unknown) => { listQuery = input; return Promise.resolve([{
          id: "schedule-1",
          name: "Shift",
          startAt: new Date(1_000),
          endAt: new Date(2_000),
          assignments: [{ agentId }],
        }]); },
      },
      $transaction: async (queries: Array<Promise<unknown>>) => Promise.all(queries),
    } as unknown as PrismaClient;

    const result = await new ScheduleService(prisma, clock, ids).list({
      page: 2,
      pageSize: 10,
      agentId,
      startAtFrom: 500,
      endAtTo: 2_500,
      includeAgents: false,
    });

    assert.deepEqual(countQuery, {
      where: {
        assignments: { some: { agentId } },
        startAt: { gte: new Date(500) },
        endAt: { lte: new Date(2_500) },
      },
    });
    assert.deepEqual(listQuery, {
      where: {
        assignments: { some: { agentId } },
        startAt: { gte: new Date(500) },
        endAt: { lte: new Date(2_500) },
      },
      orderBy: [{ startAt: "asc" }, { id: "asc" }],
      skip: 10,
      take: 10,
      include: { assignments: { orderBy: { agentId: "asc" }, include: { agent: true } } },
    });
    assert.deepEqual(result.pagination, { page: 2, page_size: 10, total_items: 1, total_pages: 1 });
    assert.equal("agents" in result.items[0]!, false);
  });

  it("translates exhausted serialization retries to service_unavailable", async () => {
    let attempts = 0;
    const retryError = new Prisma.PrismaClientKnownRequestError("serialization failure", {
      code: "P2034",
      clientVersion: "6.12.0",
    });
    const prisma = {
      $transaction: async () => { attempts += 1; throw retryError; },
    } as unknown as PrismaClient;

    await assert.rejects(
      new ScheduleService(prisma, clock, ids).create({
        name: "Shift",
        start_at: 1_000,
        end_at: 2_000,
        agent_ids: [agentId],
      }),
      (error: unknown) => error instanceof AppError
        && error.statusCode === 503
        && error.code === "service_unavailable",
    );
    assert.equal(attempts, 3);
  });

  it("translates all unique write failures to duplicate_schedule", async () => {
    const duplicateError = new Prisma.PrismaClientKnownRequestError("unique constraint", {
      code: "P2002",
      clientVersion: "6.12.0",
    });
    const prisma = {
      $transaction: async () => { throw duplicateError; },
    } as unknown as PrismaClient;

    await assert.rejects(
      new ScheduleService(prisma, clock, ids).create({
        name: "Shift",
        start_at: 1_000,
        end_at: 2_000,
        agent_ids: [agentId],
      }),
      (error: unknown) => error instanceof AppError
        && error.statusCode === 409
        && error.code === "duplicate_schedule"
        && error.message === "A schedule with this name and time window already exists",
    );
  });
});
