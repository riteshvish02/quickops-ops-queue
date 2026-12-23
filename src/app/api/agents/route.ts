import { getDb, listAgents, listRequests } from "@/lib/db";
import { serverError } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const db = getDb();
    const requests = listRequests(db);
    const agents = listAgents(db).map((agent) => {
      const usedPoints = requests
        .filter((r) => r.assignedAgentId === agent.id)
        .reduce((sum, r) => sum + r.effortPoints, 0);
      return { ...agent, usedPoints, remainingPoints: agent.capacityPoints - usedPoints };
    });
    return Response.json({ agents });
  } catch (err) {
    return serverError(err);
  }
}
