export const SKILLS = ["api", "ui", "data", "security"] as const;
export const PRIORITIES = [1, 2, 3] as const;

export type Skill = (typeof SKILLS)[number];
export type Priority = (typeof PRIORITIES)[number];
export type UnassignedReason = "no_matching_skill" | "no_capacity";

export interface Agent {
  id: string;
  name: string;
  skills: Skill[];
  capacityPoints: number;
}

// Named OpsRequest so it doesn't clash with the global fetch Request type.
export interface OpsRequest {
  id: string;
  title: string;
  priority: Priority;
  createdAt: string;
  skill: Skill;
  effortPoints: number;
  assignedAgentId: string | null;
  // null means the request has not been through an assignment run yet
  unassignedReason: UnassignedReason | null;
}

export interface NewRequestInput {
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
}

export interface AgentWithLoad extends Agent {
  usedPoints: number;
  remainingPoints: number;
}

export interface RunResult {
  assignedCount: number;
  assigned: { requestId: string; agentId: string }[];
  unassignedIds: string[];
  unassigned: { requestId: string; reason: UnassignedReason }[];
}
