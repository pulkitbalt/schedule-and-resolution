export interface ReportSchedule {
  scheduleId: string;
  scheduleName: string;
  startMs: number;
  endMs: number;
}

export interface AgentSchedules {
  agentId: string;
  agentName: string;
  schedules: ReportSchedule[];
}

export interface MatchedSchedule {
  schedule_id: string;
  schedule_name: string;
  start_at: number;
  end_at: number;
  business_milliseconds: number;
}

export interface AgentBusinessTime {
  agent_id: string;
  agent_name: string;
  business_milliseconds: number;
  business_seconds: number;
  business_hours: number;
  matched_schedules: MatchedSchedule[];
}

interface Interval {
  start: number;
  end: number;
}

function mergedDuration(intervals: Interval[]): number {
  const sorted = [...intervals].sort((left, right) => left.start - right.start || left.end - right.end);
  let total = 0;
  let current: Interval | undefined;

  for (const interval of sorted) {
    if (!current) {
      current = { ...interval };
    } else if (interval.start <= current.end) {
      current.end = Math.max(current.end, interval.end);
    } else {
      total += current.end - current.start;
      current = { ...interval };
    }
  }

  return current ? total + current.end - current.start : total;
}

export function calculateBusinessMilliseconds(input: {
  ticketStartMs: number;
  ticketEndMs: number;
  agentSchedules: AgentSchedules[];
}): AgentBusinessTime[] {
  return input.agentSchedules.map((agent) => {
    const matches = agent.schedules.flatMap((schedule): MatchedSchedule[] => {
      const start = Math.max(input.ticketStartMs, schedule.startMs);
      const end = Math.min(input.ticketEndMs, schedule.endMs);
      if (start >= end) return [];
      return [{
        schedule_id: schedule.scheduleId,
        schedule_name: schedule.scheduleName,
        start_at: schedule.startMs,
        end_at: schedule.endMs,
        business_milliseconds: end - start,
      }];
    });
    const milliseconds = mergedDuration(matches.map((match) => ({
      start: Math.max(input.ticketStartMs, match.start_at),
      end: Math.min(input.ticketEndMs, match.end_at),
    })));

    return {
      agent_id: agent.agentId,
      agent_name: agent.agentName,
      business_milliseconds: milliseconds,
      business_seconds: milliseconds / 1_000,
      business_hours: milliseconds / 3_600_000,
      matched_schedules: matches,
    };
  });
}
