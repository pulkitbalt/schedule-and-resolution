import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaClient } from "@prisma/client";
import { AppError } from "../src/lib/errors.js";
import { ScheduleService } from "../src/services/schedules.js";

const databaseUrl = process.env.INTEGRATION_DATABASE_URL;
if (!databaseUrl) throw new Error("INTEGRATION_DATABASE_URL is required for integration tests");

const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
const createdAgentIds: string[] = [];
const scheduleNamePrefix = `integration-${randomUUID()}`;
const clock = { now: () => new Date() };
const ids = { generate: randomUUID };

async function createAgent() {
  const id = randomUUID();
  createdAgentIds.push(id);
  await prisma.agent.create({
    data: {
      id,
      name: "Integration Agent",
      email: `${id}@integration.test`,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });
  return id;
}

describe("PostgreSQL schedule integration", () => {
  before(async () => prisma.$connect());
  after(async () => {
    await prisma.schedule.deleteMany({ where: { name: { startsWith: scheduleNamePrefix } } });
    await prisma.agent.deleteMany({ where: { id: { in: createdAgentIds } } });
    await prisma.$disconnect();
  });

  it("persists a schedule and its assignment", async () => {
    const agentId = await createAgent();
    const startAt = Date.now() + 3_600_000;
    const created = await new ScheduleService(prisma, clock, ids).create({
      name: `${scheduleNamePrefix}-persistence`,
      start_at: startAt,
      end_at: startAt + 3_600_000,
      agent_ids: [agentId],
    });

    const persisted = await prisma.schedule.findUnique({
      where: { id: created.id },
      include: { assignments: true },
    });
    assert.equal(persisted?.name, `${scheduleNamePrefix}-persistence`);
    assert.deepEqual(persisted?.assignments.map((assignment) => assignment.agentId), [agentId]);
  });

  it("allows only one of two concurrent overlapping schedules", async () => {
    const agentId = await createAgent();
    const startAt = Date.now() + 10_800_000;
    const service = new ScheduleService(prisma, clock, ids);
    const results = await Promise.allSettled([
      service.create({
        name: `${scheduleNamePrefix}-concurrent-a`,
        start_at: startAt,
        end_at: startAt + 3_600_000,
        agent_ids: [agentId],
      }),
      service.create({
        name: `${scheduleNamePrefix}-concurrent-b`,
        start_at: startAt + 1_800_000,
        end_at: startAt + 5_400_000,
        agent_ids: [agentId],
      }),
    ]);

    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    const rejected = results.find((result) => result.status === "rejected");
    assert.ok(rejected?.status === "rejected");
    assert.ok(rejected.reason instanceof AppError);
    assert.equal(rejected.reason.code, "schedule_overlap");
  });
});
