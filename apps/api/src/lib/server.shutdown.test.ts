import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import { installGracefulShutdown } from "../server.js";

function fakeApp(close: () => Promise<void>) {
  return {
    close,
    log: { info: () => undefined, error: () => undefined },
  } as unknown as Pick<FastifyInstance, "close" | "log">;
}

describe("installGracefulShutdown", () => {
  it("closes once across repeated termination signals and cancels the deadline", async () => {
    const signals = new EventEmitter();
    let closes = 0;
    let cancelled: unknown;
    const timeoutHandle = {};
    installGracefulShutdown(fakeApp(async () => { closes += 1; }), {
      signalSource: signals,
      scheduleTimeout: () => timeoutHandle,
      cancelTimeout: (handle) => { cancelled = handle; },
      exit: () => assert.fail("must not exit after a clean close"),
    });

    signals.emit("SIGTERM", "SIGTERM");
    signals.emit("SIGINT", "SIGINT");
    await Promise.resolve();

    assert.equal(closes, 1);
    assert.equal(cancelled, timeoutHandle);
  });

  it("forces a non-zero exit when close exceeds the deadline", () => {
    const signals = new EventEmitter();
    let deadline: (() => void) | undefined;
    let exitCode: number | undefined;
    installGracefulShutdown(fakeApp(() => new Promise(() => undefined)), {
      signalSource: signals,
      timeoutMs: 30_000,
      scheduleTimeout: (callback, timeoutMs) => {
        assert.equal(timeoutMs, 30_000);
        deadline = callback;
        return {};
      },
      exit: (code) => { exitCode = code; },
    });

    signals.emit("SIGINT", "SIGINT");
    assert.ok(deadline);
    deadline();

    assert.equal(exitCode, 1);
  });
});
