import { useId } from "react";
import type { Schedule } from "../../../api/types";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { commonCopy, schedulesCopy } from "../../../constants/copy";
import { formatDateTime, getUserTimeZone } from "../../../utils/time";

type ScheduleActionsProps = {
  schedule: Schedule;
  onEdit: (schedule: Schedule) => void;
  onDelete: (schedule: Schedule) => void;
  deleting: boolean;
};

type Props = Omit<ScheduleActionsProps, "schedule"> & {
  schedules: Schedule[];
};

export function ScheduleList({ schedules, ...actions }: Props) {
  const timeZone = getUserTimeZone();
  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-panel md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-ink text-xs uppercase tracking-wider text-white/70">
            <tr><th className="px-5 py-4">{schedulesCopy.tableSchedule}</th><th className="px-5 py-4">{schedulesCopy.localWindow(timeZone)}</th><th className="px-5 py-4">{schedulesCopy.agents}</th><th className="px-5 py-4">{schedulesCopy.status}</th><th className="px-5 py-4 text-right">{schedulesCopy.actions}</th></tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {schedules.map((schedule) => <ScheduleTableRow key={schedule.id} schedule={schedule} {...actions} />)}
          </tbody>
        </table>
      </div>
      <div className="grid gap-4 md:hidden">
        {schedules.map((schedule) => <ScheduleCard key={schedule.id} schedule={schedule} {...actions} />)}
      </div>
    </>
  );
}

function ScheduleActions({ schedule, onEdit, onDelete, deleting }: ScheduleActionsProps) {
  const immutable = schedule.status !== "upcoming";
  const reasonId = useId();

  return (
    <div className="flex flex-col items-end gap-2">
      {immutable && <p id={reasonId} className="text-xs font-medium text-ink/60">{schedulesCopy.locked}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" className="min-h-9 px-3" disabled={immutable} aria-describedby={immutable ? reasonId : undefined} onClick={() => onEdit(schedule)}>{schedulesCopy.edit}</Button>
        <Button variant="ghost" className="min-h-9 px-3 text-rust" disabled={immutable || deleting} aria-describedby={immutable ? reasonId : undefined} onClick={() => onDelete(schedule)}>{schedulesCopy.delete}</Button>
      </div>
    </div>
  );
}

function ScheduleTableRow({ schedule, ...actions }: ScheduleActionsProps) {
  return (
    <tr className="align-middle hover:bg-paper/60">
      <td className="px-5 py-4"><span className="font-bold">{schedule.name}</span>{schedule.status !== "upcoming" && <span className="mt-1 block text-xs text-ink/45">{schedulesCopy.historical}</span>}</td>
      <td className="px-5 py-4"><span className="block">{formatDateTime(schedule.start_at)}</span><span className="mt-1 block text-ink/50">{commonCopy.to} {formatDateTime(schedule.end_at)}</span></td>
      <td className="px-5 py-4"><span className="font-bold">{schedule.assigned_agent_count}</span><span className="ml-1 text-ink/55">{schedulesCopy.assigned}</span></td>
      <td className="px-5 py-4"><Badge status={schedule.status} /></td>
      <td className="px-5 py-4"><ScheduleActions schedule={schedule} {...actions} /></td>
    </tr>
  );
}

function ScheduleCard({ schedule, ...actions }: ScheduleActionsProps) {
  return (
    <article className="rounded-2xl border border-ink/10 bg-white p-5 shadow-panel">
      <div className="flex items-start justify-between gap-4"><h2 className="font-serif text-xl font-bold">{schedule.name}</h2><Badge status={schedule.status} /></div>
      <dl className="mt-5 grid grid-cols-[5rem_1fr] gap-x-3 gap-y-3 text-sm">
        <dt className="text-ink/50">{schedulesCopy.starts}</dt><dd className="font-medium">{formatDateTime(schedule.start_at)}</dd>
        <dt className="text-ink/50">{schedulesCopy.ends}</dt><dd className="font-medium">{formatDateTime(schedule.end_at)}</dd>
        <dt className="text-ink/50">{schedulesCopy.agents}</dt><dd className="font-medium">{schedule.assigned_agent_count} {schedulesCopy.assigned}</dd>
      </dl>
      <div className="mt-5 border-t border-ink/10 pt-4"><ScheduleActions schedule={schedule} {...actions} /></div>
    </article>
  );
}
