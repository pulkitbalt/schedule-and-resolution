export type Agent = {
  id: string;
  name: string;
  email: string;
  assignment_count: number;
};

export type ScheduleStatus = "upcoming" | "active" | "completed";

export type ScheduleAgent = Pick<Agent, "id" | "name" | "email">;

export type Schedule = {
  id: string;
  name: string;
  start_at: number;
  end_at: number;
  status: ScheduleStatus;
  assigned_agent_count: number;
  agent_ids: string[];
  agents?: ScheduleAgent[];
};

export type Pagination = {
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
};

export type ScheduleList = {
  items: Schedule[];
  pagination: Pagination;
};

export type SchedulePayload = {
  name: string;
  start_at: number;
  end_at: number;
  agent_ids: string[];
};

export type ScheduleFilters = {
  page: number;
  pageSize: number;
  agentId: string;
  startAtFrom?: number;
  endAtTo?: number;
};

export type Ticket = {
  id: string;
  start_at: number;
  end_at: number;
};

export type MatchedSchedule = {
  schedule_id: string;
  schedule_name: string;
  start_at: number;
  end_at: number;
  business_milliseconds: number;
};

export type AgentResolution = {
  agent_id: string;
  agent_name: string;
  business_milliseconds: number;
  business_seconds: number;
  business_hours: number;
  matched_schedules: MatchedSchedule[];
};

export type ResolutionReport = {
  ticket: Ticket;
  agents: AgentResolution[];
};
