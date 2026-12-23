import type { Agent, OpsRequest, UnassignedReason } from "./types";

export type Decision =
  | { requestId: string; agentId: string }
  | { requestId: string; reason: UnassignedReason };

const byNumericId = new Intl.Collator("en", { numeric: true }).compare;

export function compareRequests(a: OpsRequest, b: OpsRequest): number {
  return (
    a.priority - b.priority ||
    Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
    byNumericId(a.id, b.id)
  );
}

/**
 * Works out a decision for every request that is not assigned yet.
 * Existing assignments are never touched; they only count against capacity.
 */
export function assign(agents: Agent[], requests: OpsRequest[]): Decision[] {
  const remaining = new Map(agents.map((a) => [a.id, a.capacityPoints]));
  for (const r of requests) {
    if (r.assignedAgentId && remaining.has(r.assignedAgentId)) {
      remaining.set(r.assignedAgentId, remaining.get(r.assignedAgentId)! - r.effortPoints);
    }
  }

  const pending = requests.filter((r) => !r.assignedAgentId).sort(compareRequests);
  const decisions: Decision[] = [];

  for (const request of pending) {
    const skilled = agents.filter((a) => a.skills.includes(request.skill));
    if (skilled.length === 0) {
      decisions.push({ requestId: request.id, reason: "no_matching_skill" });
      continue;
    }

    let best: { agent: Agent; left: number } | null = null;
    for (const agent of skilled) {
      const left = remaining.get(agent.id)! - request.effortPoints;
      if (left < 0) continue;
      if (!best || left > best.left || (left === best.left && byNumericId(agent.id, best.agent.id) < 0)) {
        best = { agent, left };
      }
    }

    if (!best) {
      decisions.push({ requestId: request.id, reason: "no_capacity" });
      continue;
    }

    remaining.set(best.agent.id, best.left);
    decisions.push({ requestId: request.id, agentId: best.agent.id });
  }

  return decisions;
}
