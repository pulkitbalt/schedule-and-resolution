import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppShell } from "./AppShell";

describe("AppShell", () => {
  it("moves focus to main content on initial render and pathname changes", async () => {
    render(
      <MemoryRouter initialEntries={["/schedules"]}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="schedules" element={<h1>Schedules screen</h1>} />
            <Route path="reports" element={<h1>Reports screen</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    const main = screen.getByRole("main");
    await waitFor(() => expect(main).toHaveFocus());
    fireEvent.click(screen.getByRole("link", { name: "Reports" }));
    expect(await screen.findByRole("heading", { name: "Reports screen" })).toBeInTheDocument();
    await waitFor(() => expect(main).toHaveFocus());
  });
});
