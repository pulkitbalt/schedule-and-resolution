import type { ScheduleStatus } from "../../api/types";

const styles: Record<ScheduleStatus, string> = {
  upcoming: "bg-lime/40 text-green-950",
  active: "bg-blue-100 text-blue-900",
  completed: "bg-stone-200 text-stone-700",
};

export function Badge({ status }: { status: ScheduleStatus }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ${styles[status]}`}>{status}</span>;
}
