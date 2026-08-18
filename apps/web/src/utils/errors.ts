import { ApiError } from "../api/client";
import { apiErrorCopy, commonCopy, schedulesCopy } from "../constants/copy";

export function friendlyApiError(error: unknown, fallback: string = commonCopy.unexpectedError): string {
  if (!(error instanceof ApiError)) return fallback;

  if (error.code === "schedule_overlap") {
    const conflicts = Array.isArray(error.details?.conflicts) ? error.details.conflicts : [];
    const names = conflicts.reduce<string[]>((result, conflict) => {
      if (!conflict || typeof conflict !== "object") return result;
      const item = conflict as Record<string, unknown>;
      const agent = item.agent_name ?? item.agent_id;
      const schedule = item.schedule_name ?? item.schedule_id;
      const label = agent && schedule ? `${String(agent)} / ${String(schedule)}` : String(agent ?? schedule ?? "");
      if (label) result.push(label);
      return result;
    }, []);
    return names.length > 0 ? schedulesCopy.overlap(names) : apiErrorCopy.schedule_overlap;
  }

  return apiErrorCopy[error.code as keyof typeof apiErrorCopy] ?? fallback;
}
