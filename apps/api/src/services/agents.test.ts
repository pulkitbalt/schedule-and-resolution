import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";
import { AgentService } from "./agents.js";

describe("AgentService", () => {
  it("delegates stable ordering and maps assignment counts", async () => {
    let query: unknown;
    const prisma = {
      agent: {
        findMany: async (input: unknown) => {
          query = input;
          return [{ id: "agent-1", name: "Asha", email: "asha@example.com", _count: { assignments: 2 } }];
        },
      },
    } as unknown as PrismaClient;

    const result = await new AgentService(prisma).list();

    assert.deepEqual(query, {
      orderBy: [{ name: "asc" }, { id: "asc" }],
      include: { _count: { select: { assignments: true } } },
    });
    assert.deepEqual(result, [{
      id: "agent-1",
      name: "Asha",
      email: "asha@example.com",
      assignment_count: 2,
    }]);
  });
});
