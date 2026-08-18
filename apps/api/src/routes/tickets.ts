import type { FastifyPluginAsync } from "fastify";
import { parseInput } from "../lib/validation.js";
import { ticketBodySchema, ticketParamsSchema, type TicketInput } from "../schemas/tickets.js";

export interface TicketRoutesService {
  create(input: TicketInput): Promise<{ id: string } & Record<string, unknown>>;
  get(id: string): Promise<unknown>;
  report(id: string): Promise<unknown>;
}

export function ticketRoutes(service: TicketRoutesService): FastifyPluginAsync {
  return async (app) => {
    app.post("/tickets", async (request, reply) => {
      const body = parseInput(ticketBodySchema, request.body);
      const data = await service.create(body);
      return reply.header("Location", `/api/tickets/${data.id}`).code(201).send({ data });
    });

    app.get("/tickets/:ticket_id", async (request) => {
      const { ticket_id } = parseInput(ticketParamsSchema, request.params);
      return { data: await service.get(ticket_id) };
    });

    app.get("/tickets/:ticket_id/resolution-time", async (request) => {
      const { ticket_id } = parseInput(ticketParamsSchema, request.params);
      return { data: await service.report(ticket_id) };
    });
  };
}
