import type { PrismaClient } from "@prisma/client";

export class AgentService {
  constructor(private readonly prisma: PrismaClient) {}

  async list() {
    const agents = await this.prisma.agent.findMany({
      orderBy: [{ name: "asc" }, { id: "asc" }],
      include: { _count: { select: { assignments: true } } },
    });
    return agents.map((agent) => ({
      id: agent.id,
      name: agent.name,
      email: agent.email,
      assignment_count: agent._count.assignments,
    }));
  }
}
