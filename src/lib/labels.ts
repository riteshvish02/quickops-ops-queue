import type { OpsRequest, Priority } from "./types";

export const PRIORITY_LABEL: Record<Priority, string> = {
  1: "High",
  2: "Medium",
  3: "Low",
};

export function reasonText(r: OpsRequest): string {
  switch (r.unassignedReason) {
    case "no_matching_skill":
      return `No agent has the ${r.skill} skill`;
    case "no_capacity":
      return `No ${r.skill} agent has ${r.effortPoints} ${r.effortPoints === 1 ? "point" : "points"} free`;
    default:
      return "Waiting for the next run";
  }
}
