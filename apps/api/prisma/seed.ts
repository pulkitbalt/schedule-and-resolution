import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const seededAt = new Date("2026-08-01T00:00:00.000Z");

function deterministicUuid(value: string): string {
  const hex = createHash("sha256").update(value).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const agents = [
  {
    id: "0f4d2d4b-9f1e-4a48-9f9b-bf9b6d8c9d31",
    name: "Asha Patel",
    email: "asha.patel@example.com",
  },
  {
    id: "5c1ae6aa-a2b4-4fe8-8b15-8ff8a6f8e4d0",
    name: "Marco Silva",
    email: "marco.silva@example.com",
  },
  {
    id: "83f54e20-3147-4d80-a80c-27c654af863c",
    name: "Lena Okafor",
    email: "lena.okafor@example.com",
  },
  {
    id: "b5b61a71-d0f3-4cf0-92a8-d1471de1c625",
    name: "Noor Rahman",
    email: "noor.rahman@example.com",
  },
  {
    id: "d21c7b72-78af-4aaf-a913-7f159703fb32",
    name: "Diego Morales",
    email: "diego.morales@example.com",
  },
] as const;

const scheduleDefinitions = [
  {
    id: "2d5d6f58-84e1-44b1-9a85-1b49dbf9c1e2",
    name: "Monday Morning Support",
    startAt: new Date("2026-08-10T08:00:00.000Z"),
    endAt: new Date("2026-08-10T12:00:00.000Z"),
    agentIds: [agents[0].id, agents[1].id],
  },
  {
    id: "acdc7691-b9ec-490f-8565-81b5c9bc1bb8",
    name: "Monday Afternoon Support",
    startAt: new Date("2026-08-10T12:00:00.000Z"),
    endAt: new Date("2026-08-10T16:00:00.000Z"),
    agentIds: [agents[0].id, agents[2].id],
  },
  {
    id: "f7c68db5-d947-4e5a-8528-71fc758f193d",
    name: "Monday Evening Support",
    startAt: new Date("2026-08-10T16:00:00.000Z"),
    endAt: new Date("2026-08-10T20:00:00.000Z"),
    agentIds: [agents[1].id, agents[3].id],
  },
  {
    id: "d70efbb5-b5a2-4f0a-bfa8-661fc4ce772d",
    name: "Tuesday Morning Support",
    startAt: new Date("2026-08-11T08:00:00.000Z"),
    endAt: new Date("2026-08-11T12:00:00.000Z"),
    agentIds: [agents[1].id, agents[2].id],
  },
  {
    id: "52480e6b-fc45-40c4-a419-9d7b3936ed52",
    name: "Tuesday Afternoon Support",
    startAt: new Date("2026-08-11T12:00:00.000Z"),
    endAt: new Date("2026-08-11T16:00:00.000Z"),
    agentIds: [agents[0].id, agents[3].id],
  },
  {
    id: "1ebf35ad-a74e-43c0-9c03-2f576bc5958b",
    name: "Tuesday Evening Support",
    startAt: new Date("2026-08-11T16:00:00.000Z"),
    endAt: new Date("2026-08-11T20:00:00.000Z"),
    agentIds: [agents[2].id, agents[4].id],
  },
  {
    id: "601d945c-200d-4b96-8d67-7c92da9540aa",
    name: "Wednesday Day Support",
    startAt: new Date("2026-08-12T09:00:00.000Z"),
    endAt: new Date("2026-08-12T17:00:00.000Z"),
    agentIds: [agents[0].id, agents[4].id],
  },
  {
    id: "fc074123-f72b-446a-b460-1e379fe14042",
    name: "Wednesday Evening Support",
    startAt: new Date("2026-08-12T17:00:00.000Z"),
    endAt: new Date("2026-08-12T21:00:00.000Z"),
    agentIds: [agents[1].id, agents[3].id],
  },
  {
    id: "bb212128-aae8-4b3e-8752-4b261ee08086",
    name: "Thursday Early Support",
    startAt: new Date("2026-08-13T08:00:00.000Z"),
    endAt: new Date("2026-08-13T14:00:00.000Z"),
    agentIds: [agents[2].id, agents[3].id],
  },
  {
    id: "40cf88f8-5731-42e5-b73f-5394f8d2d66b",
    name: "Thursday Late Support",
    startAt: new Date("2026-08-13T14:00:00.000Z"),
    endAt: new Date("2026-08-13T20:00:00.000Z"),
    agentIds: [agents[0].id, agents[4].id],
  },
  {
    id: "6e119fc9-feab-4f7f-ae5c-d1b8572f984e",
    name: "Friday Day Support",
    startAt: new Date("2026-08-14T07:00:00.000Z"),
    endAt: new Date("2026-08-14T15:00:00.000Z"),
    agentIds: [agents[1].id, agents[4].id],
  },
  {
    id: "d930c66c-413d-407a-a4ea-9e63674ab184",
    name: "Friday Evening Support",
    startAt: new Date("2026-08-14T15:00:00.000Z"),
    endAt: new Date("2026-08-14T23:00:00.000Z"),
    agentIds: [agents[2].id, agents[3].id],
  },
  {
    id: "781069e9-61cc-46ee-a3a7-b4aab866c624",
    name: "Upcoming Monday Morning",
    startAt: new Date("2026-08-24T08:00:00.000Z"),
    endAt: new Date("2026-08-24T12:00:00.000Z"),
    agentIds: [agents[0].id, agents[1].id],
  },
  {
    id: "ca14bc19-39ff-41cf-bb5f-2b7fa24328de",
    name: "Upcoming Monday Afternoon",
    startAt: new Date("2026-08-24T13:00:00.000Z"),
    endAt: new Date("2026-08-24T17:00:00.000Z"),
    agentIds: [agents[2].id, agents[3].id],
  },
  {
    id: "b5573387-909d-4b54-9c19-dad00c503424",
    name: "Upcoming Tuesday Support",
    startAt: new Date("2026-08-25T09:00:00.000Z"),
    endAt: new Date("2026-08-25T17:00:00.000Z"),
    agentIds: [agents[0].id, agents[4].id],
  },
] as const;

const tickets = [
  {
    id: "c1d5fbdb-6f81-4f4a-9cd0-a2b7c8e7d401",
    startAt: new Date("2026-08-10T10:00:00.000Z"),
    endAt: new Date("2026-08-10T18:00:00.000Z"),
  },
  {
    id: "9edb282c-7386-48f6-98c6-63ff74fe42a6",
    startAt: new Date("2026-08-11T07:00:00.000Z"),
    endAt: new Date("2026-08-11T21:00:00.000Z"),
  },
  {
    id: "55c727a6-b578-47b0-bfda-24fd11b35732",
    startAt: new Date("2026-08-12T12:00:00.000Z"),
    endAt: new Date("2026-08-12T19:00:00.000Z"),
  },
  {
    id: "978814d1-b82b-4d42-b9f0-c717e709e9f3",
    startAt: new Date("2026-08-13T13:00:00.000Z"),
    endAt: new Date("2026-08-14T09:00:00.000Z"),
  },
  {
    id: "202682f6-d35b-457d-9545-4b5097a1e071",
    startAt: new Date("2026-08-15T09:00:00.000Z"),
    endAt: new Date("2026-08-15T17:00:00.000Z"),
  },
] as const;

async function seed() {
  await prisma.$transaction(async (transaction) => {
    for (const agent of agents) {
      const data = { ...agent, createdAt: seededAt, updatedAt: seededAt };
      await transaction.agent.upsert({
        where: { id: agent.id },
        create: data,
        update: data,
      });
    }

    for (const schedule of scheduleDefinitions) {
      const data = {
        id: schedule.id,
        name: schedule.name,
        startAt: schedule.startAt,
        endAt: schedule.endAt,
        createdAt: seededAt,
        updatedAt: seededAt,
      };
      await transaction.schedule.upsert({
        where: { id: schedule.id },
        create: data,
        update: data,
      });
    }

    const scheduleIds = scheduleDefinitions.map((schedule) => schedule.id);
    await transaction.scheduleAssignment.deleteMany({ where: { scheduleId: { in: scheduleIds } } });
    await transaction.scheduleAssignment.createMany({
      data: scheduleDefinitions.flatMap((schedule) => schedule.agentIds.map((agentId) => ({
        id: deterministicUuid(`assignment:${schedule.id}:${agentId}`),
        scheduleId: schedule.id,
        agentId,
        createdAt: seededAt,
        updatedAt: seededAt,
      }))),
    });

    for (const ticket of tickets) {
      const data = { ...ticket, createdAt: seededAt, updatedAt: seededAt };
      await transaction.ticket.upsert({
        where: { id: ticket.id },
        create: data,
        update: data,
      });
    }
  });
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
