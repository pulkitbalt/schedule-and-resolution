import type { FastifyPluginAsync } from "fastify";
export interface AgentRoutesService {
  list(): Promise<unknown>;
}

export function agentRoutes(service: AgentRoutesService): FastifyPluginAsync {
  return async (app) => {
    app.get("/agents", async () => ({ data: await service.list() }));
  };
}
