import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const unixMillisecondsSchema = z
  .number()
  .int()
  .safe()
  .finite()
  .refine((value) => !Number.isNaN(new Date(value).getTime()), "Must be valid Unix milliseconds");

export const timeRangeSchema = z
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
        params: { error_code: "invalid_time_range" },
      });
    }
  });
