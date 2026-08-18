import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as queries from "../api/queries";
import { QueryTestProvider } from "../test-utils";
import { formatDateTime, getUserTimeZone } from "../utils/time";
import { ReportDetailPage } from "./ReportDetailPage";

vi.mock("../api/queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/queries")>();
  return { ...actual, getResolutionReport: vi.fn() };
});

function renderPage() {
  return render(
    <QueryTestProvider>
      <MemoryRouter initialEntries={["/reports/ticket-42"]}>
        <Routes><Route path="/reports/:ticket_id" element={<ReportDetailPage />} /></Routes>
      </MemoryRouter>
    </QueryTestProvider>,
  );
}

describe("ReportDetailPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads the route ticket and presents exact durations and schedule details", async () => {
    vi.mocked(queries.getResolutionReport).mockResolvedValue({
      ticket: { id: "ticket-42", start_at: Date.UTC(2026, 7, 18, 9), end_at: Date.UTC(2026, 7, 18, 12) },
      agents: [
        {
          agent_id: "agent-1",
          agent_name: "Asha Patel",
          business_milliseconds: 5_400_000,
          business_seconds: 5_400,
          business_hours: 1.5,
          matched_schedules: [{ schedule_id: "shift-1", schedule_name: "Morning shift", start_at: Date.UTC(2026, 7, 18, 9), end_at: Date.UTC(2026, 7, 18, 10, 30), business_milliseconds: 5_400_000 }],
        },
        { agent_id: "agent-2", agent_name: "Marco Silva", business_milliseconds: 0, business_seconds: 0, business_hours: 0, matched_schedules: [] },
      ],
    });
    renderPage();

    expect(await screen.findAllByText("Asha Patel")).not.toHaveLength(0);
    expect(queries.getResolutionReport).toHaveBeenCalledWith("ticket-42");
    expect(screen.getAllByText("1h 30m")).not.toHaveLength(0);
    expect(screen.getAllByText("No matching schedules")).not.toHaveLength(0);
    fireEvent.click(screen.getAllByText("1 matched")[0]);
    const dialog = screen.getByRole("dialog", { name: "Asha Patel's matched shifts" });
    expect(dialog).toHaveTextContent("Morning shift");
    expect(dialog).toHaveTextContent("1h 30m");
    fireEvent.click(screen.getByRole("button", { name: "Close matched shifts" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByText(/Ticket window:/)).toHaveTextContent(formatDateTime(Date.UTC(2026, 7, 18, 9)));
    expect(screen.getByText(`Displayed in ${getUserTimeZone()}`)).toBeInTheDocument();
  });

  it("shows a retryable error state", async () => {
    vi.mocked(queries.getResolutionReport).mockRejectedValueOnce(new Error("Ticket was not found"));
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("The report could not be loaded.");
    vi.mocked(queries.getResolutionReport).mockResolvedValueOnce({ ticket: { id: "ticket-42", start_at: 1, end_at: 2 }, agents: [] });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(queries.getResolutionReport).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("No agents in the roster")).toBeInTheDocument();
  });
});
