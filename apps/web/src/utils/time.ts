import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);
dayjs.extend(timezone);

export function getUserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function parseDateTimeInput(raw: string, timeZone = getUserTimeZone()): number {
  if (!raw) return Number.NaN;
  const parsed = dayjs.tz(raw, timeZone);
  if (!parsed.isValid() || parsed.format("YYYY-MM-DDTHH:mm") !== raw) return Number.NaN;
  return parsed.valueOf();
}

export function toDateTimeInput(value: number, timeZone = getUserTimeZone()): string {
  return dayjs(value).tz(timeZone).format("YYYY-MM-DDTHH:mm");
}

export function formatDateTime(value: number, timeZone = getUserTimeZone()): string {
  return dayjs(value).tz(timeZone).format("DD MMM YYYY, HH:mm");
}

export function formatDuration(milliseconds: number): string {
  const totalMinutes = Math.floor(milliseconds / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const seconds = Math.floor((milliseconds % 60_000) / 1_000);

  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export function validateTimeRange(startRaw: string, endRaw: string): string | null {
  const start = parseDateTimeInput(startRaw);
  const end = parseDateTimeInput(endRaw);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "Enter a valid start and end time.";
  if (end <= start) return "End time must be later than start time.";
  return null;
}
