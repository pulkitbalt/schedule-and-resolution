import { Prisma, type PrismaClient } from "@prisma/client";
import type { Clock, IdGenerator } from "../lib/dependencies.js";
import { AppError, notFound } from "../lib/errors.js";
import { dateToUnixMilliseconds, scheduleStatus, unixMillisecondsToDate } from "../lib/time.js";
import { parseInput } from "../lib/validation.js";
import { uuidSchema } from "../schemas/common.js";
import { scheduleBodySchema, type ScheduleInput } from "../schemas/schedules.js";

interface ScheduleRecord {
  id: string;
  name: string;
  startAt: Date;
  endAt: Date;
  assignments: Array<{
    agentId: string;
    agent?: { id: string; name: string; email: string };
  }>;
}

function serializeSchedule(schedule: ScheduleRecord, now: Date, includeAgents = true) {
  const base = {
    id: schedule.id,
    name: schedule.name,
    start_at: dateToUnixMilliseconds(schedule.startAt),
    end_at: dateToUnixMilliseconds(schedule.endAt),
    status: scheduleStatus(schedule.startAt, schedule.endAt, now),
    assigned_agent_count: schedule.assignments.length,
    agent_ids: schedule.assignments.map((assignment) => assignment.agentId),
  };
  if (!includeAgents) return base;
  return {
    ...base,
    agents: schedule.assignments.flatMap((assignment) => assignment.agent ? [{
      id: assignment.agent.id,
      name: assignment.agent.name,
      email: assignment.agent.email,
    }] : []),
  };
}

function isRetryable(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
}

function translateWriteError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new AppError(409, "duplicate_schedule", "A schedule with this name and time window already exists");
  }
  throw error;
}

async function serializable<T>(prisma: PrismaClient, operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  const attempts = 3;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (!isRetryable(error)) throw error;
      if (attempt === attempts) {
        throw new AppError(503, "service_unavailable", "The service is temporarily unavailable");
      }
    }
  }
  throw new Error("Unreachable transaction retry state");
}

async function lockAgents(tx: Prisma.TransactionClient, agentIds: string[]): Promise<void> {
  if (agentIds.length === 0) return;
  const ids = [...agentIds].sort();
  const uuidValues = ids.map((id) => Prisma.sql`${id}::uuid`);
  const rows = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT id FROM agents WHERE id IN (${Prisma.join(uuidValues)}) ORDER BY id FOR UPDATE`,
  );
  if (rows.length !== ids.length) throw notFound("agent");
}

async function assertNoOverlap(
  tx: Prisma.TransactionClient,
  agentIds: string[],
  startAt: Date,
  endAt: Date,
  excludedScheduleId?: string,
): Promise<void> {
  if (agentIds.length === 0) return;
  const conflicts = await tx.schedule.findMany({
    where: {
      ...(excludedScheduleId ? { id: { not: excludedScheduleId } } : {}),
      startAt: { lt: endAt },
      endAt: { gt: startAt },
      assignments: { some: { agentId: { in: agentIds } } },
    },
    select: {
      id: true,
      startAt: true,
      endAt: true,
      assignments: {
        where: { agentId: { in: agentIds } },
        select: { agentId: true },
      },
    },
  });
  if (conflicts.length === 0) return;

  throw new AppError(409, "schedule_overlap", "The schedule overlaps an existing agent schedule", {
    conflicts: conflicts.flatMap((schedule) => schedule.assignments.map((assignment) => ({
      agent_id: assignment.agentId,
      schedule_id: schedule.id,
      start_at: schedule.startAt.getTime(),
      end_at: schedule.endAt.getTime(),
    }))),
  });
}

export class ScheduleService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async list(input: {
    page: number;
    pageSize: number;
    agentId?: string;
    startAtFrom?: number;
    endAtTo?: number;
    includeAgents: boolean;
  }) {
    if (input.agentId) parseInput(uuidSchema, input.agentId);
    if (input.agentId) {
      const agent = await this.prisma.agent.findUnique({ where: { id: input.agentId }, select: { id: true } });
      if (!agent) throw notFound("agent");
    }
    const where: Prisma.ScheduleWhereInput = {
      ...(input.agentId ? { assignments: { some: { agentId: input.agentId } } } : {}),
      ...(input.startAtFrom !== undefined ? { startAt: { gte: unixMillisecondsToDate(input.startAtFrom) } } : {}),
      ...(input.endAtTo !== undefined ? { endAt: { lte: unixMillisecondsToDate(input.endAtTo) } } : {}),
    };
    const [totalItems, schedules] = await this.prisma.$transaction([
      this.prisma.schedule.count({ where }),
      this.prisma.schedule.findMany({
        where,
        orderBy: [{ startAt: "asc" }, { id: "asc" }],
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize,
        include: { assignments: { orderBy: { agentId: "asc" }, include: { agent: true } } },
      }),
    ]);
    const now = this.clock.now();
    return {
      items: schedules.map((schedule) => serializeSchedule(schedule, now, input.includeAgents)),
      pagination: {
        page: input.page,
        page_size: input.pageSize,
        total_items: totalItems,
        total_pages: Math.ceil(totalItems / input.pageSize),
      },
    };
  }

  async get(id: string) {
    parseInput(uuidSchema, id);
    const schedule = await this.prisma.schedule.findUnique({
      where: { id },
      include: { assignments: { orderBy: { agentId: "asc" }, include: { agent: true } } },
    });
    if (!schedule) throw notFound("schedule");
    return serializeSchedule(schedule, this.clock.now());
  }

  async create(input: ScheduleInput) {
    const validated = parseInput(scheduleBodySchema, input);
    try {
      return await serializable(this.prisma, async (tx) => {
        const startAt = unixMillisecondsToDate(validated.start_at);
        const endAt = unixMillisecondsToDate(validated.end_at);
        await lockAgents(tx, validated.agent_ids);
        const now = this.clock.now();
        if (startAt <= now) throw new AppError(409, "schedule_started", "Only future schedules can be created");
        await assertNoOverlap(tx, validated.agent_ids, startAt, endAt);
        const schedule = await tx.schedule.create({
          data: {
            id: this.ids.generate(),
            name: validated.name,
            startAt,
            endAt,
            createdAt: now,
            updatedAt: now,
            assignments: {
              create: validated.agent_ids.map((agentId) => ({
                id: this.ids.generate(),
                agentId,
                createdAt: now,
                updatedAt: now,
              })),
            },
          },
          include: { assignments: { orderBy: { agentId: "asc" }, include: { agent: true } } },
        });
        return serializeSchedule(schedule, now);
      });
    } catch (error) {
      translateWriteError(error);
    }
  }

  async update(id: string, input: ScheduleInput) {
    parseInput(uuidSchema, id);
    const validated = parseInput(scheduleBodySchema, input);
    try {
      return await serializable(this.prisma, async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string }>>(
          Prisma.sql`SELECT id FROM schedules WHERE id = ${id}::uuid FOR UPDATE`,
        );
        if (locked.length === 0) throw notFound("schedule");
        const existing = await tx.schedule.findUniqueOrThrow({
          where: { id },
          include: { assignments: { select: { agentId: true } } },
        });
        const startAt = unixMillisecondsToDate(validated.start_at);
        const endAt = unixMillisecondsToDate(validated.end_at);
        const lockedAgentIds = [...new Set([
          ...validated.agent_ids,
          ...existing.assignments.map((assignment) => assignment.agentId),
        ])];
        await lockAgents(tx, lockedAgentIds);
        const now = this.clock.now();
        if (existing.startAt <= now || startAt <= now) {
          throw new AppError(409, "schedule_started", "Only future schedules can be updated");
        }
        await assertNoOverlap(tx, validated.agent_ids, startAt, endAt, id);
        await tx.scheduleAssignment.deleteMany({ where: { scheduleId: id } });
        const schedule = await tx.schedule.update({
          where: { id },
          data: {
            name: validated.name,
            startAt,
            endAt,
            updatedAt: now,
            assignments: {
              create: validated.agent_ids.map((agentId) => ({
                id: this.ids.generate(),
                agentId,
                createdAt: now,
                updatedAt: now,
              })),
            },
          },
          include: { assignments: { orderBy: { agentId: "asc" }, include: { agent: true } } },
        });
        return serializeSchedule(schedule, now);
      });
    } catch (error) {
      translateWriteError(error);
    }
  }

  async delete(id: string): Promise<void> {
    parseInput(uuidSchema, id);
    await serializable(this.prisma, async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT id FROM schedules WHERE id = ${id}::uuid FOR UPDATE`,
      );
      if (locked.length === 0) throw notFound("schedule");
      const schedule = await tx.schedule.findUniqueOrThrow({ where: { id } });
      if (schedule.startAt <= this.clock.now()) {
        throw new AppError(409, "schedule_started", "Started schedules cannot be deleted");
      }
      await tx.schedule.delete({ where: { id } });
    });
  }
}
