import { useEffect, useRef, useState } from "react";
import type { AgentResolution } from "../../../api/types";
import { Button } from "../../../components/ui/Button";
import { commonCopy, reportsCopy } from "../../../constants/copy";
import { formatDateTime, formatDuration } from "../../../utils/time";

export function ReportResults({ agents }: { agents: AgentResolution[] }) {
  const [selectedAgent, setSelectedAgent] = useState<AgentResolution | null>(null);

  if (agents.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-ink/25 bg-white p-12 text-center">
        <p className="font-serif text-2xl font-bold">{reportsCopy.noAgentsTitle}</p>
        <p className="mt-2 text-sm text-ink/60">{reportsCopy.noAgentsDescription}</p>
      </div>
    );
  }

  const maximum = Math.max(...agents.map((agent) => agent.business_milliseconds), 1);
  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-panel md:block">
        <table className="w-full text-left">
          <thead className="bg-ink text-xs uppercase tracking-wider text-white/70"><tr><th className="px-6 py-4">{reportsCopy.agent}</th><th className="px-6 py-4">{reportsCopy.businessDuration}</th><th className="px-6 py-4">{reportsCopy.matchedSchedules}</th></tr></thead>
          <tbody className="divide-y divide-ink/10">{agents.map((agent) => <ReportRow key={agent.agent_id} agent={agent} maximum={maximum} onShowSchedules={setSelectedAgent} />)}</tbody>
        </table>
      </div>
      <div className="grid gap-4 md:hidden">{agents.map((agent) => <ReportCard key={agent.agent_id} agent={agent} maximum={maximum} onShowSchedules={setSelectedAgent} />)}</div>
      <p className="mt-4 text-xs leading-5 text-ink/50">{reportsCopy.durationNote}</p>
      {selectedAgent && <MatchedSchedulesDialog agent={selectedAgent} onClose={() => setSelectedAgent(null)} />}
    </>
  );
}

function DurationBar({ value, maximum }: { value: number; maximum: number }) {
  const width = value === 0 ? 0 : Math.max((value / maximum) * 100, 3);
  return <div aria-hidden="true" className="mt-2 h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-ink/10"><div className="h-full rounded-full bg-moss" style={{ width: `${width}%` }} /></div>;
}

function ScheduleDetailsButton({ agent, onShow }: { agent: AgentResolution; onShow: (agent: AgentResolution) => void }) {
  if (agent.matched_schedules.length === 0) return <span className="text-sm text-ink/45">{reportsCopy.noMatches}</span>;
  return (
    <button type="button" className="text-sm font-semibold text-moss underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss" onClick={() => onShow(agent)}>
      {reportsCopy.matched(agent.matched_schedules.length)}
    </button>
  );
}

function MatchedSchedulesDialog({ agent, onClose }: { agent: AgentResolution; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog ref={dialogRef} aria-labelledby="matched-schedules-title" onCancel={(event) => { event.preventDefault(); dialogRef.current?.close(); }} onClose={onClose} className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/70">
      <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">{reportsCopy.matchedSchedules}</p>
            <h2 id="matched-schedules-title" className="font-serif text-2xl font-bold">{reportsCopy.matchedDialogTitle(agent.agent_name)}</h2>
          </div>
          <Button aria-label={reportsCopy.closeMatchedSchedules} variant="ghost" className="min-h-9 px-3 text-xl" onClick={() => dialogRef.current?.close()}>×</Button>
        </div>
        <ul className="mt-6 divide-y divide-ink/10 border-y border-ink/10">
          {agent.matched_schedules.map((schedule) => (
            <li key={schedule.schedule_id} className="py-4">
              <div className="flex items-baseline justify-between gap-4">
                <strong>{schedule.schedule_name}</strong>
                <span className="shrink-0 font-serif font-bold">{formatDuration(schedule.business_milliseconds)}</span>
              </div>
              <span className="mt-1 block text-sm text-ink/60">{formatDateTime(schedule.start_at)} {commonCopy.to} {formatDateTime(schedule.end_at)}</span>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}

function ReportRow({ agent, maximum, onShowSchedules }: { agent: AgentResolution; maximum: number; onShowSchedules: (agent: AgentResolution) => void }) {
  return (
    <tr className="align-top hover:bg-paper/60">
      <td className="px-6 py-5 font-bold">{agent.agent_name}</td>
      <td className="px-6 py-5"><span className="font-serif text-xl font-bold">{formatDuration(agent.business_milliseconds)}</span><DurationBar value={agent.business_milliseconds} maximum={maximum} /></td>
      <td className="px-6 py-5"><ScheduleDetailsButton agent={agent} onShow={onShowSchedules} /></td>
    </tr>
  );
}

function ReportCard({ agent, maximum, onShowSchedules }: { agent: AgentResolution; maximum: number; onShowSchedules: (agent: AgentResolution) => void }) {
  return (
    <article className="rounded-2xl border border-ink/10 bg-white p-5 shadow-panel">
      <p className="text-sm font-bold text-ink/55">{agent.agent_name}</p>
      <p className="mt-1 font-serif text-3xl font-bold">{formatDuration(agent.business_milliseconds)}</p>
      <DurationBar value={agent.business_milliseconds} maximum={maximum} />
      <div className="mt-5 border-t border-ink/10 pt-4"><ScheduleDetailsButton agent={agent} onShow={onShowSchedules} /></div>
    </article>
  );
}
