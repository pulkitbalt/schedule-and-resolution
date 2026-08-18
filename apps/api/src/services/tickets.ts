import type { PrismaClient } from "@prisma/client";
import type { Clock, IdGenerator } from "../lib/dependencies.js";
import { AppError, notFound } from "../lib/errors.js";
import { unixMillisecondsToDate } from "../lib/time.js";
import { parseInput } from "../lib/validation.js";
import { uuidSchema } from "../schemas/common.js";
import { ticketBodySchema, type TicketInput } from "../schemas/tickets.js";
import { calculateBusinessMilliseconds } from "./report.js";

function serializeTicket(ticket: { id: string; startAt: Date; endAt: Date }) {
  return { id: ticket.id, start_at: ticket.startAt.getTime(), end_at: ticket.endAt.getTime() };
}

export class TicketService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async create(input: TicketInput) {
    const validated = parseInput(ticketBodySchema, input);
    const now = this.clock.now();
    if (validated.start_at > now.getTime() || validated.end_at > now.getTime()) {
      throw new AppError(400, "ticket_in_future", "Ticket times cannot be in the future");
    }
    const ticket = await this.prisma.ticket.create({
      data: {
        id: this.ids.generate(),
        startAt: unixMillisecondsToDate(validated.start_at),
        endAt: unixMillisecondsToDate(validated.end_at),
        createdAt: now,
        updatedAt: now,
      },
    });
    return serializeTicket(ticket);
  }

  async get(id: string) {
    parseInput(uuidSchema, id);
    const ticket = await this.prisma.ticket.findUnique({ where: { id } });
    if (!ticket) throw notFound("ticket");
    return serializeTicket(ticket);
  }

  async report(id: string) {
    parseInput(uuidSchema, id);
    const ticket = await this.prisma.ticket.findUnique({ where: { id } });
    if (!ticket) throw notFound("ticket");
    const agents = await this.prisma.agent.findMany({
      orderBy: [{ name: "asc" }, { id: "asc" }],
      include: {
        assignments: {
          where: {
            schedule: {
              startAt: { lt: ticket.endAt },
              endAt: { gt: ticket.startAt },
            },
          },
          include: { schedule: true },
        },
      },
    });
    return {
      ticket: serializeTicket(ticket),
      agents: calculateBusinessMilliseconds({
        ticketStartMs: ticket.startAt.getTime(),
        ticketEndMs: ticket.endAt.getTime(),
        agentSchedules: agents.map((agent) => ({
          agentId: agent.id,
          agentName: agent.name,
          schedules: agent.assignments.map(({ schedule }) => ({
            scheduleId: schedule.id,
            scheduleName: schedule.name,
            startMs: schedule.startAt.getTime(),
            endMs: schedule.endAt.getTime(),
          })),
        })),
      }),
    };
  }
}
