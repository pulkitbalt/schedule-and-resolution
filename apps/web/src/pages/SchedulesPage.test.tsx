import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as queries from "../api/queries";
import { ApiError } from "../api/client";
import type { Agent, Schedule, ScheduleFilters, ScheduleList } from "../api/types";
import { QueryTestProvider } from "../test-utils";
import { getUserTimeZone, parseDateTimeInput } from "../utils/time";
import { SchedulesPage } from "./SchedulesPage";

const timeZone = getUserTimeZone();
const filterStartLabel = `Starts from (${timeZone})`;
const editorStartLabel = `Starts (${timeZone})`;
const editorEndLabel = `Ends (${timeZone})`;

vi.mock("../api/queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/queries")>();
  return {
    ...actual,
    getAgents: vi.fn(),
    getSchedules: vi.fn(),
    createSchedule: vi.fn(),
    updateSchedule: vi.fn(),
    deleteSchedule: vi.fn(),
  };
});

const scheduleData: ScheduleList = {
  items: [
    { id: "future", name: "Future shift", start_at: Date.UTC(2030, 7, 20, 9), end_at: Date.UTC(2030, 7, 20, 17), status: "upcoming", assigned_agent_count: 1, agent_ids: ["agent-1"] },
    { id: "past", name: "Past shift", start_at: Date.UTC(2026, 7, 10, 9), end_at: Date.UTC(2026, 7, 10, 17), status: "completed", assigned_agent_count: 1, agent_ids: ["agent-1"] },
  ],
  pagination: { page: 1, page_size: 25, total_items: 2, total_pages: 2 },
};

const agents: Agent[] = [
  { id: "agent-1", name: "Asha Patel", email: "asha@example.com", assignment_count: 2 },
  { id: "agent-2", name: "Marco Silva", email: "marco@example.com", assignment_count: 1 },
];

const currentFilters: ScheduleFilters = { page: 1, pageSize: 25, agentId: "" };

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function renderPage(client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })) {
  return { client, ...render(<QueryTestProvider client={client}><SchedulesPage /></QueryTestProvider>) };
}

describe("SchedulesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(queries.getAgents).mockResolvedValue(agents);
    vi.mocked(queries.getSchedules).mockResolvedValue(scheduleData);
  });

  it("renders schedule states and a visible explanation for locked actions", async () => {
    renderPage();

    expect(await screen.findAllByText("Future shift")).not.toHaveLength(0);
    expect(screen.getAllByText("Past shift")).not.toHaveLength(0);
    expect(screen.getAllByText("Locked because this schedule has started.")).toHaveLength(2);
    const editButtons = screen.getAllByRole("button", { name: "Edit" });
    expect(editButtons.some((button) => button.hasAttribute("disabled"))).toBe(true);
    expect(editButtons.some((button) => !button.hasAttribute("disabled"))).toBe(true);
  });

  it("applies filters and requests the next page", async () => {
    renderPage();
    await screen.findAllByText("Future shift");

    fireEvent.change(screen.getByLabelText("Agent"), { target: { value: "agent-1" } });
    fireEvent.change(screen.getByLabelText(filterStartLabel), { target: { value: "2026-08-18T09:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    await waitFor(() => expect(queries.getSchedules).toHaveBeenCalledWith(expect.objectContaining({
      page: 1,
      agentId: "agent-1",
      startAtFrom: parseDateTimeInput("2026-08-18T09:00"),
    })));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(queries.getSchedules).toHaveBeenCalledWith(expect.objectContaining({ page: 2 })));
  });

  it("creates a schedule and invalidates the schedules root key", async () => {
    vi.mocked(queries.createSchedule).mockResolvedValue(scheduleData.items[0]);
    const { client } = renderPage();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    await screen.findAllByText("Future shift");

    fireEvent.click(screen.getByRole("button", { name: "+ New schedule" }));
    fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "New shift" } });
    fireEvent.change(screen.getByLabelText(editorStartLabel), { target: { value: "2030-08-22T09:00" } });
    fireEvent.change(screen.getByLabelText(editorEndLabel), { target: { value: "2030-08-22T17:00" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Asha Patel/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));

    await waitFor(() => expect(queries.createSchedule).toHaveBeenCalledWith(expect.objectContaining({ name: "New shift", agent_ids: ["agent-1"] })));
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: queries.queryKeys.schedulesRoot }));
  });

  it("optimistically updates every matching schedule page and closes on success", async () => {
    const pending = deferred<Schedule>();
    vi.mocked(queries.updateSchedule).mockReturnValue(pending.promise);
    const { client } = renderPage();
    await screen.findAllByText("Future shift");
    const secondFilters: ScheduleFilters = { page: 2, pageSize: 25, agentId: "" };
    client.setQueryData<ScheduleList>(queries.queryKeys.schedules(secondFilters), scheduleData);

    fireEvent.click(screen.getAllByRole("button", { name: "Edit" }).find((button) => !button.hasAttribute("disabled"))!);
    fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "Updated shift" } });
    fireEvent.change(screen.getByLabelText(editorStartLabel), { target: { value: "2031-08-20T10:00" } });
    fireEvent.change(screen.getByLabelText(editorEndLabel), { target: { value: "2031-08-20T18:00" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Asha Patel/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Marco Silva/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));

    await waitFor(() => expect(client.getQueryData<ScheduleList>(queries.queryKeys.schedules(currentFilters))?.items[0]).toMatchObject({
      name: "Updated shift",
      start_at: parseDateTimeInput("2031-08-20T10:00"),
      end_at: parseDateTimeInput("2031-08-20T18:00"),
      agent_ids: ["agent-2"],
      assigned_agent_count: 1,
      agents: [{ id: "agent-2", name: "Marco Silva", email: "marco@example.com" }],
    }));
    expect(client.getQueryData<ScheduleList>(queries.queryKeys.schedules(secondFilters))?.items[0].name).toBe("Updated shift");

    pending.resolve({ ...scheduleData.items[0], name: "Updated shift" });
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Edit schedule" })).not.toBeInTheDocument());
  });

  it("rolls back every optimistic schedule page when an update fails", async () => {
    const pending = deferred<Schedule>();
    vi.mocked(queries.updateSchedule).mockReturnValue(pending.promise);
    const { client } = renderPage();
    await screen.findAllByText("Future shift");
    const secondFilters: ScheduleFilters = { page: 2, pageSize: 25, agentId: "" };
    client.setQueryData<ScheduleList>(queries.queryKeys.schedules(secondFilters), scheduleData);

    fireEvent.click(screen.getAllByRole("button", { name: "Edit" }).find((button) => !button.hasAttribute("disabled"))!);
    fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "Temporary name" } });
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
    await waitFor(() => expect(client.getQueryData<ScheduleList>(queries.queryKeys.schedules(secondFilters))?.items[0].name).toBe("Temporary name"));

    pending.reject(new ApiError("database conflict detail", 409, "duplicate_schedule"));

    expect(await screen.findByRole("alert")).toHaveTextContent("A schedule with this name and time window already exists.");
    expect(screen.getByRole("alert")).not.toHaveTextContent("database conflict detail");
    expect(client.getQueryData<ScheduleList>(queries.queryKeys.schedules(currentFilters))?.items[0].name).toBe("Future shift");
    expect(client.getQueryData<ScheduleList>(queries.queryKeys.schedules(secondFilters))?.items[0].name).toBe("Future shift");
  });
});
