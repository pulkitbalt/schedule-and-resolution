import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as queries from "../api/queries";
import { ApiError } from "../api/client";
import { QueryTestProvider } from "../test-utils";
import { getUserTimeZone, parseDateTimeInput } from "../utils/time";
import { ReportsPage } from "./ReportsPage";

const timeZone = getUserTimeZone();
const startLabel = `Ticket started (${timeZone})`;
const endLabel = `Ticket resolved (${timeZone})`;

vi.mock("../api/queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/queries")>();
  return { ...actual, createTicket: vi.fn() };
});

function renderPage() {
  return render(
    <QueryTestProvider>
      <MemoryRouter initialEntries={["/reports"]}>
        <Routes>
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reports/:ticketId" element={<p>Saved report</p>} />
        </Routes>
      </MemoryRouter>
    </QueryTestProvider>,
  );
}

describe("ReportsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(Date, "now").mockReturnValue(parseDateTimeInput("2026-08-19T00:00"));
  });
  afterEach(() => vi.restoreAllMocks());

  it("marks both empty inputs invalid and focuses the first", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Calculate business time" }));

    const start = screen.getByLabelText(startLabel);
    expect(start).toHaveFocus();
    expect(start).toBeRequired();
    expect(start).toHaveAttribute("aria-invalid", "true");
    expect(start).toHaveAccessibleDescription("Enter a valid start time.");
    expect(screen.getByLabelText(endLabel)).toHaveAccessibleDescription("Enter a valid end time.");
    expect(queries.createTicket).not.toHaveBeenCalled();
  });

  it("focuses the end input when the range is reversed", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(startLabel), { target: { value: "2026-08-18T10:00" } });
    fireEvent.change(screen.getByLabelText(endLabel), { target: { value: "2026-08-18T09:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Calculate business time" }));

    expect(screen.getByLabelText(endLabel)).toHaveFocus();
    expect(screen.getByLabelText(endLabel)).toHaveAccessibleDescription("End time must be later than start time.");
  });

  it("rejects future ticket times before creating a report", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(startLabel), { target: { value: "2030-08-18T09:00" } });
    fireEvent.change(screen.getByLabelText(endLabel), { target: { value: "2030-08-18T11:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Calculate business time" }));

    expect(screen.getByLabelText(startLabel)).toHaveFocus();
    expect(screen.getByLabelText(startLabel)).toHaveAccessibleDescription("Ticket times cannot be in the future.");
    expect(queries.createTicket).not.toHaveBeenCalled();
  });

  it("creates the ticket with user-timezone milliseconds and navigates to its report", async () => {
    const startAt = parseDateTimeInput("2026-08-18T09:00");
    const endAt = parseDateTimeInput("2026-08-18T11:00");
    vi.mocked(queries.createTicket).mockResolvedValue({ id: "ticket-42", start_at: startAt, end_at: endAt });
    renderPage();
    fireEvent.change(screen.getByLabelText(startLabel), { target: { value: "2026-08-18T09:00" } });
    fireEvent.change(screen.getByLabelText(endLabel), { target: { value: "2026-08-18T11:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Calculate business time" }));

    await waitFor(() => expect(queries.createTicket).toHaveBeenCalledOnce());
    expect(vi.mocked(queries.createTicket).mock.calls[0]?.[0]).toEqual({
      start_at: startAt,
      end_at: endAt,
    });
    expect(await screen.findByText("Saved report")).toBeInTheDocument();
  });

  it("shows friendly API errors with high contrast on the dark form", async () => {
    vi.mocked(queries.createTicket).mockRejectedValue(new ApiError("database constraint detail", 422, "invalid_time_range"));
    renderPage();
    fireEvent.change(screen.getByLabelText(startLabel), { target: { value: "2026-08-18T09:00" } });
    fireEvent.change(screen.getByLabelText(endLabel), { target: { value: "2026-08-18T11:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Calculate business time" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The end time must be later than the start time.");
    expect(alert).not.toHaveTextContent("database constraint detail");
    expect(alert).toHaveClass("bg-red-50", "text-red-950");
  });
});
