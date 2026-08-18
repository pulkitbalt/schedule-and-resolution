import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "./client";

afterEach(() => vi.unstubAllGlobals());

describe("apiRequest", () => {
  it("unwraps successful data envelopes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { id: "ticket-1" } }),
    }));
    await expect(apiRequest<{ id: string }>("/api/tickets/ticket-1")).resolves.toEqual({ id: "ticket-1" });
  });

  it("preserves structured error details for overlap messages", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: { code: "schedule_overlap", message: "Overlapping window", details: { conflicts: ["one"] } } }),
    }));
    const error = await apiRequest("/api/schedules").catch((value: unknown) => value);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: "schedule_overlap", details: { conflicts: ["one"] } });
  });
});
