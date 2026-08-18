import { apiRequest } from "./client";
import type {
  Agent,
  ResolutionReport,
  Schedule,
  ScheduleFilters,
  ScheduleList,
  SchedulePayload,
  Ticket,
} from "./types";

const schedulesRoot = ["schedules"] as const;

export const queryKeys = {
  agents: ["agents"] as const,
  schedulesRoot,
  schedules: (filters: ScheduleFilters) => [...schedulesRoot, filters] as const,
  report: (ticketId: string) => ["reports", ticketId] as const,
};

export function getAgents() {
  return apiRequest<Agent[]>("/api/agents");
}

export function getSchedules(filters: ScheduleFilters) {
  const params = new URLSearchParams({
    page: String(filters.page),
    page_size: String(filters.pageSize),
    include_agents: "true",
  });
  if (filters.agentId) params.set("agent_id", filters.agentId);
  if (filters.startAtFrom !== undefined) params.set("start_at_from", String(filters.startAtFrom));
  if (filters.endAtTo !== undefined) params.set("end_at_to", String(filters.endAtTo));
  return apiRequest<ScheduleList>(`/api/schedules?${params}`);
}

export function createSchedule(payload: SchedulePayload) {
  return apiRequest<Schedule>("/api/schedules", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateSchedule(id: string, payload: SchedulePayload) {
  return apiRequest<Schedule>(`/api/schedules/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteSchedule(id: string) {
  return apiRequest<void>(`/api/schedules/${id}`, { method: "DELETE" });
}

export function createTicket(payload: Pick<Ticket, "start_at" | "end_at">) {
  return apiRequest<Ticket>("/api/tickets", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getResolutionReport(ticketId: string) {
  return apiRequest<ResolutionReport>(`/api/tickets/${ticketId}/resolution-time`);
}
