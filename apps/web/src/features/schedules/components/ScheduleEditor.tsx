import { useEffect, useReducer, useRef, type FormEvent } from "react";
import type { Agent, Schedule, SchedulePayload } from "../../../api/types";
import { Alert } from "../../../components/ui/Alert";
import { Button } from "../../../components/ui/Button";
import { schedulesCopy, validationCopy } from "../../../constants/copy";
import { getUserTimeZone, parseDateTimeInput, toDateTimeInput } from "../../../utils/time";

type Props = {
  agents: Agent[];
  schedule: Schedule | null;
  open: boolean;
  saving: boolean;
  saveError: string | null;
  onClose: () => void;
  onSave: (payload: SchedulePayload) => void;
};

type FieldErrors = Partial<Record<"name" | "start" | "end" | "agents", string>>;

type EditorState = {
  name: string;
  start: string;
  end: string;
  agentIds: string[];
  errors: FieldErrors;
};

type EditorAction =
  | { type: "fieldChanged"; field: "name" | "start" | "end"; value: string }
  | { type: "agentToggled"; id: string }
  | { type: "validationCompleted"; errors: FieldErrors };

const fieldIds = {
  name: "schedule-name",
  start: "schedule-start",
  end: "schedule-end",
  agents: "schedule-agents",
} as const;

function initialState(schedule: Schedule | null): EditorState {
  return {
    name: schedule?.name ?? "",
    start: schedule ? toDateTimeInput(schedule.start_at) : "",
    end: schedule ? toDateTimeInput(schedule.end_at) : "",
    agentIds: schedule?.agent_ids ?? [],
    errors: {},
  };
}

function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "fieldChanged":
      return { ...state, [action.field]: action.value };
    case "agentToggled":
      return {
        ...state,
        agentIds: state.agentIds.includes(action.id)
          ? state.agentIds.filter((agentId) => agentId !== action.id)
          : [...state.agentIds, action.id],
      };
    case "validationCompleted":
      return { ...state, errors: action.errors };
  }
}

export function ScheduleEditor({ agents, schedule, open, saving, saveError, onClose, onSave }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="schedule-editor-title"
      onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}
      onClose={() => { if (open && !saving) onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/70"
    >
      {open && (
        <ScheduleEditorForm
          key={schedule?.id ?? "new"}
          agents={agents}
          schedule={schedule}
          saving={saving}
          saveError={saveError}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </dialog>
  );
}

type FormProps = Omit<Props, "open">;

function ScheduleEditorForm({ agents, schedule, saving, saveError, onClose, onSave }: FormProps) {
  const nameRef = useRef<HTMLInputElement>(null);
  const startRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLInputElement>(null);
  const agentsRef = useRef<HTMLFieldSetElement>(null);
  const [state, dispatch] = useReducer(editorReducer, schedule, initialState);
  const selectedAgentIds = new Set(state.agentIds);
  const timeZone = getUserTimeZone();

  function submit(event: FormEvent) {
    event.preventDefault();
    const startMs = parseDateTimeInput(state.start);
    const endMs = parseDateTimeInput(state.end);
    const nextErrors: FieldErrors = {};

    if (!state.name.trim()) nextErrors.name = validationCopy.nameRequired;
    if (!Number.isFinite(startMs)) nextErrors.start = validationCopy.startInvalid;
    if (!Number.isFinite(endMs)) nextErrors.end = validationCopy.endInvalid;
    if (Number.isFinite(startMs) && startMs <= Date.now()) nextErrors.start = validationCopy.startNotFuture;
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) {
      nextErrors.end = validationCopy.endBeforeStart;
    }
    if (state.agentIds.length === 0) nextErrors.agents = validationCopy.agentsRequired;

    dispatch({ type: "validationCompleted", errors: nextErrors });
    const firstInvalid = (["name", "start", "end", "agents"] as const).find((field) => nextErrors[field]);
    if (firstInvalid) {
      ({ name: nameRef, start: startRef, end: endRef, agents: agentsRef }[firstInvalid].current)?.focus();
      return;
    }

    onSave({
      name: state.name.trim(),
      start_at: startMs,
      end_at: endMs,
      agent_ids: state.agentIds,
    });
  }

  return (
    <form onSubmit={submit} className="p-5 sm:p-7" noValidate>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-moss">{schedulesCopy.editorEyebrow(timeZone)}</p>
          <h2 id="schedule-editor-title" className="font-serif text-2xl font-bold">{schedule ? schedulesCopy.editTitle : schedulesCopy.newTitle}</h2>
        </div>
        <Button aria-label={schedulesCopy.closeEditor} variant="ghost" className="min-h-9 px-3 text-xl" onClick={onClose} disabled={saving}>×</Button>
      </div>

      <div className="space-y-5">
        <div>
          <label className="block text-sm font-bold" htmlFor={fieldIds.name}>{schedulesCopy.name}</label>
          <input
            ref={nameRef}
            id={fieldIds.name}
            className="field mt-2"
            value={state.name}
            onChange={(event) => dispatch({ type: "fieldChanged", field: "name", value: event.target.value })}
            maxLength={120}
            required
            aria-invalid={Boolean(state.errors.name)}
            aria-describedby={state.errors.name ? `${fieldIds.name}-error` : undefined}
            autoFocus
          />
          {state.errors.name && <p id={`${fieldIds.name}-error`} className="mt-2 text-sm text-rust">{state.errors.name}</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-bold" htmlFor={fieldIds.start}>{schedulesCopy.start(timeZone)}</label>
            <input ref={startRef} id={fieldIds.start} className="field mt-2" type="datetime-local" value={state.start} onChange={(event) => dispatch({ type: "fieldChanged", field: "start", value: event.target.value })} required aria-invalid={Boolean(state.errors.start)} aria-describedby={state.errors.start ? `${fieldIds.start}-error` : undefined} />
            {state.errors.start && <p id={`${fieldIds.start}-error`} className="mt-2 text-sm text-rust">{state.errors.start}</p>}
          </div>
          <div>
            <label className="block text-sm font-bold" htmlFor={fieldIds.end}>{schedulesCopy.end(timeZone)}</label>
            <input ref={endRef} id={fieldIds.end} className="field mt-2" type="datetime-local" value={state.end} onChange={(event) => dispatch({ type: "fieldChanged", field: "end", value: event.target.value })} required aria-invalid={Boolean(state.errors.end)} aria-describedby={state.errors.end ? `${fieldIds.end}-error` : undefined} />
            {state.errors.end && <p id={`${fieldIds.end}-error`} className="mt-2 text-sm text-rust">{state.errors.end}</p>}
          </div>
        </div>
        <fieldset ref={agentsRef} id={fieldIds.agents} tabIndex={-1} aria-required="true" aria-invalid={Boolean(state.errors.agents)} aria-describedby={state.errors.agents ? `${fieldIds.agents}-error` : undefined}>
          <legend className="text-sm font-bold">{schedulesCopy.assignedAgents}</legend>
          <div className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded-xl border border-ink/15 p-2">
            {agents.length === 0 ? (
              <p className="p-3 text-sm text-ink/60">{schedulesCopy.noAgents}</p>
            ) : agents.map((agent) => (
              <label key={agent.id} className="flex cursor-pointer items-center gap-3 rounded-lg p-2.5 hover:bg-paper">
                <input type="checkbox" checked={selectedAgentIds.has(agent.id)} onChange={() => dispatch({ type: "agentToggled", id: agent.id })} className="size-4 accent-moss" />
                <span><span className="block text-sm font-semibold">{agent.name}</span><span className="block text-xs text-ink/55">{agent.email}</span></span>
              </label>
            ))}
          </div>
          {state.errors.agents && <p id={`${fieldIds.agents}-error`} className="mt-2 text-sm text-rust">{state.errors.agents}</p>}
        </fieldset>
        {saveError && <Alert>{saveError}</Alert>}
      </div>

      <div className="mt-7 flex justify-end gap-3 border-t border-ink/10 pt-5">
        <Button variant="secondary" onClick={onClose} disabled={saving}>{schedulesCopy.cancel}</Button>
        <Button type="submit" disabled={saving || agents.length === 0}>{saving ? schedulesCopy.saving : schedulesCopy.save}</Button>
      </div>
    </form>
  );
}
