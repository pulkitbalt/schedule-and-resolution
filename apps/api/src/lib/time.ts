import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";

dayjs.extend(utc);

export function unixMillisecondsToDate(value: number): Date {
  return dayjs.utc(value).toDate();
}

export function dateToUnixMilliseconds(value: Date): number {
  return value.getTime();
}

export function scheduleStatus(
  startAt: Date,
  endAt: Date,
  now: Date,
): "upcoming" | "active" | "completed" {
  if (now < startAt) return "upcoming";
  if (now < endAt) return "active";
  return "completed";
}
