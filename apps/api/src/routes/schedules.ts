import type { FastifyPluginAsync } from "fastify";
import { parseInput } from "../lib/validation.js";
import { scheduleBodySchema, scheduleParamsSchema, scheduleQuerySchema } from "../schemas/schedules.js";
import type { ScheduleInput } from "../schemas/schedules.js";

export interface ScheduleRoutesService {
  list(input: {
    page: number;
    pageSize: number;
    agentId?: string;
    startAtFrom?: number;
    endAtTo?: number;
    includeAgents: boolean;
  }): Promise<unknown>;
  get(id: string): Promise<unknown>;
  create(input: ScheduleInput): Promise<{ id: string } & Record<string, unknown>>;
  update(id: string, input: ScheduleInput): Promise<unknown>;
  delete(id: string): Promise<void>;
}

export function scheduleRoutes(service: ScheduleRoutesService): FastifyPluginAsync {
  return async (app) => {
    app.get("/schedules", async (request) => {
      const query = parseInput(scheduleQuerySchema, request.query);
      const data = await service.list({
        page: query.page,
        pageSize: query.page_size,
        includeAgents: query.include_agents,
        ...(query.agent_id ? { agentId: query.agent_id } : {}),
        ...(query.start_at_from !== undefined ? { startAtFrom: query.start_at_from } : {}),
        ...(query.end_at_to !== undefined ? { endAtTo: query.end_at_to } : {}),
      });
      return { data };
    });

    app.get("/schedules/:schedule_id", async (request) => {
      const { schedule_id } = parseInput(scheduleParamsSchema, request.params);
      return { data: await service.get(schedule_id) };
    });

    app.post("/schedules", async (request, reply) => {
      const body = parseInput(scheduleBodySchema, request.body);
      const data = await service.create(body);
      return reply.header("Location", `/api/schedules/${data.id}`).code(201).send({ data });
    });

    app.put("/schedules/:schedule_id", async (request) => {
      const { schedule_id } = parseInput(scheduleParamsSchema, request.params);
      const body = parseInput(scheduleBodySchema, request.body);
      return { data: await service.update(schedule_id, body) };
    });

    app.delete("/schedules/:schedule_id", async (request, reply) => {
      const { schedule_id } = parseInput(scheduleParamsSchema, request.params);
      await service.delete(schedule_id);
      return reply.code(204).send();
    });
  };
}
