import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useReducer, useRef, type FormEvent } from "react";
import {
  createSchedule,
  deleteSchedule,
  getAgents,
  getSchedules,
  queryKeys,
  updateSchedule,
} from "../api/queries";
import type { Agent, Schedule, ScheduleFilters, ScheduleList as ScheduleListResponse, SchedulePayload } from "../api/types";
import { ErrorState, LoadingState } from "../components/PageState";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { schedulesCopy, validationCopy } from "../constants/copy";
import { ScheduleEditor } from "../features/schedules/components/ScheduleEditor";
import { ScheduleList } from "../features/schedules/components/ScheduleList";
import { friendlyApiError } from "../utils/errors";
import { getUserTimeZone, parseDateTimeInput } from "../utils/time";

type SaveVariables = { schedule: Schedule | null; payload: SchedulePayload };

type PageState = {
  filters: ScheduleFilters;
  agentFilter: string;
  startFilter: string;
  endFilter: string;
  filterError: { field: "start" | "end"; message: string } | null;
  editorOpen: boolean;
  editingSchedule: Schedule | null;
  deleteError: string | null;
};

type PageAction =
  | { type: "filterDraftChanged"; field: "agentFilter" | "startFilter" | "endFilter"; value: string }
  | { type: "filterErrorSet"; error: PageState["filterError"] }
  | { type: "filtersApplied"; startAtFrom?: number; endAtTo?: number }
  | { type: "filtersCleared" }
  | { type: "pageChanged"; page: number }
  | { type: "pageSizeChanged"; pageSize: number }
  | { type: "editorOpened"; schedule: Schedule | null }
  | { type: "editorClosed" }
  | { type: "deleteErrorSet"; error: string | null };

const initialPageState: PageState = {
  filters: { page: 1, pageSize: 25, agentId: "" },
  agentFilter: "",
  startFilter: "",
  endFilter: "",
  filterError: null,
  editorOpen: false,
  editingSchedule: null,
  deleteError: null,
};

function pageReducer(state: PageState, action: PageAction): PageState {
  switch (action.type) {
    case "filterDraftChanged":
      return { ...state, [action.field]: action.value };
    case "filterErrorSet":
      return { ...state, filterError: action.error };
    case "filtersApplied":
      return {
        ...state,
        filterError: null,
        filters: {
          ...state.filters,
          page: 1,
          agentId: state.agentFilter,
          startAtFrom: action.startAtFrom,
          endAtTo: action.endAtTo,
        },
      };
    case "filtersCleared":
      return {
        ...state,
        agentFilter: "",
        startFilter: "",
        endFilter: "",
        filterError: null,
        filters: { page: 1, pageSize: state.filters.pageSize, agentId: "" },
      };
    case "pageChanged":
      return { ...state, filters: { ...state.filters, page: action.page } };
    case "pageSizeChanged":
      return { ...state, filters: { ...state.filters, page: 1, pageSize: action.pageSize } };
    case "editorOpened":
      return { ...state, editorOpen: true, editingSchedule: action.schedule };
    case "editorClosed":
      return { ...state, editorOpen: false, editingSchedule: null };
    case "deleteErrorSet":
      return { ...state, deleteError: action.error };
  }
}

export function SchedulesPage() {
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(pageReducer, initialPageState);
  const timeZone = getUserTimeZone();
  const startFilterRef = useRef<HTMLInputElement>(null);
  const endFilterRef = useRef<HTMLInputElement>(null);

  const agentsQuery = useQuery({ queryKey: queryKeys.agents, queryFn: getAgents });
  const schedulesQuery = useQuery({
    queryKey: queryKeys.schedules(state.filters),
    queryFn: () => getSchedules(state.filters),
    placeholderData: keepPreviousData,
  });

  const saveMutation = useMutation({
    mutationFn: ({ schedule, payload }: SaveVariables) => schedule ? updateSchedule(schedule.id, payload) : createSchedule(payload),
    onMutate: async ({ schedule, payload }: SaveVariables) => {
      if (!schedule) return undefined;
      await queryClient.cancelQueries({ queryKey: queryKeys.schedulesRoot });
      const snapshots = queryClient.getQueriesData<ScheduleListResponse>({ queryKey: queryKeys.schedulesRoot });
      const agentsById = new Map((queryClient.getQueryData<Agent[]>(queryKeys.agents) ?? []).map((agent) => [agent.id, agent]));

      queryClient.setQueriesData<ScheduleListResponse>({ queryKey: queryKeys.schedulesRoot }, (cached) => {
        if (!cached?.items.some((item) => item.id === schedule.id)) return cached;
        return {
          ...cached,
          items: cached.items.map((item) => item.id === schedule.id ? {
            ...item,
            name: payload.name,
            start_at: payload.start_at,
            end_at: payload.end_at,
            agent_ids: payload.agent_ids,
            assigned_agent_count: payload.agent_ids.length,
            agents: payload.agent_ids.flatMap((id) => {
              const agent = agentsById.get(id);
              return agent ? [{ id: agent.id, name: agent.name, email: agent.email }] : [];
            }),
          } : item),
        };
      });
      return { snapshots };
    },
    onSuccess: () => {
      dispatch({ type: "editorClosed" });
    },
    onError: (_error, _variables, context) => {
      context?.snapshots.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.schedulesRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.agents });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSchedule,
    onSuccess: async () => {
      dispatch({ type: "deleteErrorSet", error: null });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.schedulesRoot }),
        queryClient.invalidateQueries({ queryKey: queryKeys.agents }),
      ]);
    },
    onError: (error) => dispatch({ type: "deleteErrorSet", error: friendlyApiError(error) }),
  });

  function applyFilters(event: FormEvent) {
    event.preventDefault();
    const start = state.startFilter ? parseDateTimeInput(state.startFilter) : undefined;
    const end = state.endFilter ? parseDateTimeInput(state.endFilter) : undefined;
    if (state.startFilter && !Number.isFinite(start)) {
      dispatch({ type: "filterErrorSet", error: { field: "start", message: validationCopy.filterStartInvalid } });
      startFilterRef.current?.focus();
      return;
    }
    if (state.endFilter && !Number.isFinite(end)) {
      dispatch({ type: "filterErrorSet", error: { field: "end", message: validationCopy.filterEndInvalid } });
      endFilterRef.current?.focus();
      return;
    }
    if (start !== undefined && end !== undefined && end < start) {
      dispatch({ type: "filterErrorSet", error: { field: "end", message: validationCopy.filterRangeInvalid } });
      endFilterRef.current?.focus();
      return;
    }
    dispatch({ type: "filtersApplied", startAtFrom: start, endAtTo: end });
  }

  function clearFilters() {
    dispatch({ type: "filtersCleared" });
  }

  function openCreate() {
    saveMutation.reset();
    dispatch({ type: "editorOpened", schedule: null });
  }

  function openEdit(schedule: Schedule) {
    saveMutation.reset();
    dispatch({ type: "editorOpened", schedule });
  }

  function confirmDelete(schedule: Schedule) {
    dispatch({ type: "deleteErrorSet", error: null });
    if (window.confirm(schedulesCopy.deleteConfirmation(schedule.name))) deleteMutation.mutate(schedule.id);
  }

  const data = schedulesQuery.data;
  const currentPage = data?.pagination.page ?? state.filters.page;
  const totalPages = data?.pagination.total_pages ?? 1;

  return (
    <section>
      <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">{schedulesCopy.eyebrow}</p>
          <h1 className="page-title">{schedulesCopy.title}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-ink/65 sm:text-base">{schedulesCopy.introduction}</p>
        </div>
        <Button className="shrink-0" onClick={openCreate}>{schedulesCopy.newSchedule}</Button>
      </div>

      <form onSubmit={applyFilters} className="mb-6 rounded-2xl border border-ink/10 bg-white p-4 shadow-panel sm:p-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_auto] xl:items-end">
          <label className="text-sm font-bold">
            {schedulesCopy.agent}
            <select className="field mt-2" value={state.agentFilter} onChange={(event) => dispatch({ type: "filterDraftChanged", field: "agentFilter", value: event.target.value })}>
              <option value="">{schedulesCopy.allAgents}</option>
              {(agentsQuery.data ?? []).map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold">
            {schedulesCopy.startsFrom(timeZone)}
              <input ref={startFilterRef} id="schedule-filter-start" className="field mt-2" type="datetime-local" value={state.startFilter} onChange={(event) => dispatch({ type: "filterDraftChanged", field: "startFilter", value: event.target.value })} aria-invalid={state.filterError?.field === "start"} aria-describedby={state.filterError?.field === "start" ? "schedule-filter-error" : undefined} />
          </label>
          <label className="text-sm font-bold">
            {schedulesCopy.endsBy(timeZone)}
              <input ref={endFilterRef} id="schedule-filter-end" className="field mt-2" type="datetime-local" value={state.endFilter} onChange={(event) => dispatch({ type: "filterDraftChanged", field: "endFilter", value: event.target.value })} aria-invalid={state.filterError?.field === "end"} aria-describedby={state.filterError?.field === "end" ? "schedule-filter-error" : undefined} />
          </label>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1">{schedulesCopy.apply}</Button>
            <Button variant="ghost" onClick={clearFilters}>{schedulesCopy.clear}</Button>
          </div>
        </div>
        {state.filterError && <div id="schedule-filter-error" className="mt-4"><Alert>{state.filterError.message}</Alert></div>}
      </form>

      {state.deleteError && <div className="mb-5"><Alert>{state.deleteError}</Alert></div>}
      {agentsQuery.isError && <div className="mb-5"><Alert>{schedulesCopy.agentsLoadError}</Alert></div>}

      {schedulesQuery.isPending ? (
        <LoadingState label={schedulesCopy.loading} />
      ) : schedulesQuery.isError ? (
        <ErrorState message={friendlyApiError(schedulesQuery.error)} retry={() => schedulesQuery.refetch()} />
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink/25 bg-white px-6 py-16 text-center">
          <p className="font-serif text-2xl font-bold">{schedulesCopy.emptyTitle}</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink/60">{schedulesCopy.emptyDescription}</p>
          <Button className="mt-5" onClick={openCreate}>{schedulesCopy.createSchedule}</Button>
        </div>
      ) : (
        <>
          <ScheduleList schedules={data.items} onEdit={openEdit} onDelete={confirmDelete} deleting={deleteMutation.isPending} />
          <div className="mt-5 flex flex-col items-center justify-between gap-4 sm:flex-row">
            <p className="text-sm text-ink/60">{schedulesCopy.pagination(data.pagination.total_items, currentPage, Math.max(totalPages, 1))}</p>
            <div className="flex items-center gap-2">
              <label className="mr-2 text-sm font-medium">{schedulesCopy.rows} <select className="rounded-md border border-ink/20 bg-white px-2 py-2" value={state.filters.pageSize} onChange={(event) => dispatch({ type: "pageSizeChanged", pageSize: Number(event.target.value) })}><option>10</option><option>25</option><option>50</option></select></label>
              <Button variant="secondary" disabled={currentPage <= 1} onClick={() => dispatch({ type: "pageChanged", page: state.filters.page - 1 })}>{schedulesCopy.previous}</Button>
              <Button variant="secondary" disabled={currentPage >= totalPages} onClick={() => dispatch({ type: "pageChanged", page: state.filters.page + 1 })}>{schedulesCopy.next}</Button>
            </div>
          </div>
        </>
      )}

      <ScheduleEditor
        agents={agentsQuery.data ?? []}
        schedule={state.editingSchedule}
        open={state.editorOpen}
        saving={saveMutation.isPending}
        saveError={saveMutation.isError ? friendlyApiError(saveMutation.error) : null}
        onClose={() => dispatch({ type: "editorClosed" })}
        onSave={(payload) => saveMutation.mutate({ schedule: state.editingSchedule, payload })}
      />
    </section>
  );
}
