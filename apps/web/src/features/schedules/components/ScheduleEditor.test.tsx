import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Agent, Schedule } from "../../../api/types";
import { getUserTimeZone, parseDateTimeInput } from "../../../utils/time";
import { ScheduleEditor } from "./ScheduleEditor";

const timeZone = getUserTimeZone();
const startLabel = `Starts (${timeZone})`;
const endLabel = `Ends (${timeZone})`;

const agents: Agent[] = [
  { id: "agent-1", name: "Asha Patel", email: "asha@example.com", assignment_count: 0 },
];

const baseProps = {
  agents,
  schedule: null,
  open: true,
  saving: false,
  saveError: null,
  onClose: vi.fn(),
};

describe("ScheduleEditor", () => {
  afterEach(() => vi.restoreAllMocks());

  it("associates validation errors and focuses the first invalid field", () => {
    const onSave = vi.fn();
    render(<ScheduleEditor {...baseProps} onSave={onSave} />);

    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));

    const name = screen.getByLabelText("Schedule name");
    expect(name).toHaveFocus();
    expect(name).toBeRequired();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("Schedule name is required.");
    expect(screen.getByLabelText(startLabel)).toHaveAccessibleDescription("Enter a valid start time.");
    expect(screen.getByRole("group", { name: "Assigned agents" })).toHaveAccessibleDescription("Choose at least one agent.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("submits user-timezone values as Unix milliseconds", () => {
    const onSave = vi.fn();
    render(<ScheduleEditor {...baseProps} onSave={onSave} />);

    fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "  Morning support  " } });
    fireEvent.change(screen.getByLabelText(startLabel), { target: { value: "2030-08-18T09:00" } });
    fireEvent.change(screen.getByLabelText(endLabel), { target: { value: "2030-08-18T11:00" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Asha Patel/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));

    expect(onSave).toHaveBeenCalledWith({
      name: "Morning support",
      start_at: parseDateTimeInput("2030-08-18T09:00"),
      end_at: parseDateTimeInput("2030-08-18T11:00"),
      agent_ids: ["agent-1"],
    });
  });

  it("requires a strictly future start when creating a schedule", () => {
    vi.spyOn(Date, "now").mockReturnValue(parseDateTimeInput("2030-01-01T09:00"));
    const onSave = vi.fn();
    render(<ScheduleEditor {...baseProps} onSave={onSave} />);

    fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "Morning support" } });
    fireEvent.change(screen.getByLabelText(startLabel), { target: { value: "2030-01-01T09:00" } });
    fireEvent.change(screen.getByLabelText(endLabel), { target: { value: "2030-01-01T11:00" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Asha Patel/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));

    expect(screen.getByLabelText(startLabel)).toHaveFocus();
    expect(screen.getByLabelText(startLabel)).toHaveAccessibleDescription("Start time must be in the future.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("requires a future start when editing an upcoming schedule", () => {
    vi.spyOn(Date, "now").mockReturnValue(parseDateTimeInput("2030-01-01T10:00"));
    const schedule: Schedule = {
      id: "schedule-1",
      name: "Existing shift",
      start_at: parseDateTimeInput("2030-01-01T09:00"),
      end_at: parseDateTimeInput("2030-01-01T17:00"),
      status: "upcoming",
      assigned_agent_count: 1,
      agent_ids: ["agent-1"],
    };
    const onSave = vi.fn();
    render(<ScheduleEditor {...baseProps} schedule={schedule} onSave={onSave} />);

    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));

    expect(screen.getByLabelText(startLabel)).toHaveAccessibleDescription("Start time must be in the future.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("populates an existing schedule and exposes server errors", () => {
    const schedule: Schedule = {
      id: "schedule-1",
      name: "Existing shift",
      start_at: Date.UTC(2030, 7, 20, 9),
      end_at: Date.UTC(2030, 7, 20, 17),
      status: "upcoming",
      assigned_agent_count: 1,
      agent_ids: ["agent-1"],
    };
    render(<ScheduleEditor {...baseProps} schedule={schedule} saveError="This overlaps Asha's shift." onSave={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "Edit schedule" })).toBeInTheDocument();
    expect(screen.getByLabelText("Schedule name")).toHaveValue("Existing shift");
    expect(screen.getByRole("checkbox", { name: /Asha Patel/ })).toBeChecked();
    expect(screen.getByRole("alert")).toHaveTextContent("This overlaps Asha's shift.");
  });
});
