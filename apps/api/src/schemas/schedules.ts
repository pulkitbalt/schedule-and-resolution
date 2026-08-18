import { z } from "zod";
import { timeRangeSchema, unixMillisecondsSchema, uuidSchema } from "./common.js";

export const scheduleBodySchema = timeRangeSchema.safeExtend({
  name: z.string().trim().min(1).max(120),
  agent_ids: z.array(uuidSchema).min(1, "At least one agent is required").superRefine((ids, context) => {
    if (new Set(ids).size !== ids.length) {
      context.addIssue({ code: "custom", message: "agent_ids must be unique" });
    }
  }),
});

export const scheduleParamsSchema = z.object({ schedule_id: uuidSchema });

export const scheduleQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(25),
  agent_id: uuidSchema.optional(),
  start_at_from: z.coerce.number().pipe(unixMillisecondsSchema).optional(),
  end_at_to: z.coerce.number().pipe(unixMillisecondsSchema).optional(),
  include_agents: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
});

export type ScheduleInput = z.infer<typeof scheduleBodySchema>;
