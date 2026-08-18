import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import Fastify, { type FastifyInstance } from "fastify";
import type { Clock, IdGenerator } from "./lib/dependencies.js";
import { systemClock, uuidGenerator } from "./lib/dependencies.js";
import { AppError } from "./lib/errors.js";
import { agentRoutes, type AgentRoutesService } from "./routes/agents.js";
import { scheduleRoutes, type ScheduleRoutesService } from "./routes/schedules.js";
import { ticketRoutes, type TicketRoutesService } from "./routes/tickets.js";
import { AgentService } from "./services/agents.js";
import { ScheduleService } from "./services/schedules.js";
import { TicketService } from "./services/tickets.js";

export interface AppOptions {
  prisma?: PrismaClient;
  clock?: Clock;
  idGenerator?: IdGenerator;
  logger?: boolean;
  services?: {
    agents: AgentRoutesService;
    schedules: ScheduleRoutesService;
    tickets: TicketRoutesService;
  };
}

interface SignalSource {
  once(signal: NodeJS.Signals, listener: (signal: NodeJS.Signals) => void): unknown;
  off(signal: NodeJS.Signals, listener: (signal: NodeJS.Signals) => void): unknown;
}

interface ShutdownOptions {
  timeoutMs?: number;
  signalSource?: SignalSource;
  exit?: (code: number) => void;
  scheduleTimeout?: (callback: () => void, timeoutMs: number) => unknown;
  cancelTimeout?: (handle: unknown) => void;
}

export function installGracefulShutdown(
  app: Pick<FastifyInstance, "close" | "log">,
  options: ShutdownOptions = {},
): () => void {
  const signalSource = options.signalSource ?? process;
  const exit = options.exit ?? ((code: number) => process.exit(code));
  const scheduleTimeout = options.scheduleTimeout
    ?? ((callback: () => void, timeoutMs: number) => setTimeout(callback, timeoutMs));
  const cancelTimeout = options.cancelTimeout
    ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  const timeoutMs = options.timeoutMs ?? 30_000;
  let shuttingDown = false;

  const handleSignal = (signal: NodeJS.Signals): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ signal }, "Shutting down");
    const timeout = scheduleTimeout(() => {
      app.log.error({ signal }, "Graceful shutdown timed out");
      exit(1);
    }, timeoutMs);

    void app.close().then(
      () => cancelTimeout(timeout),
      (error: unknown) => {
        cancelTimeout(timeout);
        app.log.error(error, "Graceful shutdown failed");
        exit(1);
      },
    );
  };

  signalSource.once("SIGINT", handleSignal);
  signalSource.once("SIGTERM", handleSignal);

  return () => {
    signalSource.off("SIGINT", handleSignal);
    signalSource.off("SIGTERM", handleSignal);
  };
}

function clientErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const { statusCode } = error as { statusCode?: unknown };
  return typeof statusCode === "number" && statusCode >= 400 && statusCode < 500 ? statusCode : undefined;
}

export function buildApp(options: AppOptions = {}) {
  const app = Fastify({ logger: options.logger ?? false });
  const prisma = options.prisma ?? new PrismaClient();
  const clock = options.clock ?? systemClock;
  const idGenerator = options.idGenerator ?? uuidGenerator;

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
      });
    }
    const statusCode = clientErrorStatus(error);
    if (statusCode) {
      return reply.code(statusCode).send({
        error: { code: "invalid_request", message: "Request validation failed" },
      });
    }
    request.log.error(error);
    return reply.code(500).send({
      error: { code: "internal_error", message: "An unexpected error occurred" },
    });
  });

  app.setNotFoundHandler((_request, reply) => reply.code(404).send({
    error: { code: "route_not_found", message: "Route not found" },
  }));

  app.get("/api/healthz", async () => {
    await prisma.$queryRaw`SELECT 1`;
    return { data: { status: "ok" } };
  });
  const services = options.services ?? {
    agents: new AgentService(prisma),
    schedules: new ScheduleService(prisma, clock, idGenerator),
    tickets: new TicketService(prisma, clock, idGenerator),
  };
  app.register(agentRoutes(services.agents), { prefix: "/api" });
  app.register(scheduleRoutes(services.schedules), { prefix: "/api" });
  app.register(ticketRoutes(services.tickets), { prefix: "/api" });
  app.addHook("onClose", async () => prisma.$disconnect());

  return app;
}

async function start(): Promise<void> {
  const app = buildApp({ logger: true });
  installGracefulShutdown(app);
  const port = Number(process.env.PORT ?? 8000);
  const host = process.env.HOST ?? "0.0.0.0";
  await app.listen({ port, host });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
