import { z } from "zod";
import { unixMillisecondsSchema, uuidSchema } from "./common.js";

export const ticketBodySchema = z
  .object({
    start_at: unixMillisecondsSchema,
    end_at: unixMillisecondsSchema,
  })
  .superRefine((value, context) => {
    if (value.end_at <= value.start_at) {
      context.addIssue({
        code: "custom",
        path: ["end_at"],
        message: "end_at must be greater than start_at",
        params: { error_code: "invalid_ticket_time_range" },
      });
    }
  });
export const ticketParamsSchema = z.object({ ticket_id: uuidSchema });

export type TicketInput = z.infer<typeof ticketBodySchema>;
