import { z } from "zod";
import { AppError } from "./errors.js";

export function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const invalidRange = result.error.issues.some(
    (issue) => issue.code === "custom" && issue.params?.error_code === "invalid_time_range",
  );
  const invalidTicketRange = result.error.issues.some(
    (issue) => issue.code === "custom" && issue.params?.error_code === "invalid_ticket_time_range",
  );
  throw new AppError(
    invalidRange ? 422 : 400,
    invalidRange || invalidTicketRange ? "invalid_time_range" : "invalid_request",
    invalidRange || invalidTicketRange ? "end_at must be greater than start_at" : "Request validation failed",
    { issues: result.error.issues },
  );
}
