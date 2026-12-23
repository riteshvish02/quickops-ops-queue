import { describe, expect, it } from "vitest";
import { assign } from "@/lib/assignment";
import { createRequest, listRequests, openDb, runAssignment } from "@/lib/db";
import type { Agent, OpsRequest } from "@/lib/types";

function agent(id: string, skills: Agent["skills"], capacityPoints: number): Agent {
  return { id, name: id, skills, capacityPoints };
}

let seq = 0;
function req(overrides: Partial<OpsRequest> = {}): OpsRequest {
  seq += 1;
  return {
    id: `R${seq}`,
    title: "Test request",
    priority: 2,
    createdAt: "2026-11-10T09:00:00.000Z",
    skill: "api",
    effortPoints: 1,
    assignedAgentId: null,
    unassignedReason: null,
    ...overrides,
  };
}

describe("assign", () => {
  it("records no_matching_skill when no agent has the skill", () => {
    const decisions = assign([agent("A1", ["api"], 5)], [req({ id: "R1", skill: "security" })]);
    expect(decisions).toEqual([{ requestId: "R1", reason: "no_matching_skill" }]);
  });

  it("records no_capacity when skilled agents are too full", () => {
    const decisions = assign(
      [agent("A1", ["api"], 2), agent("A2", ["ui"], 10)],
      [req({ id: "R1", skill: "api", effortPoints: 3 })],
    );
    expect(decisions).toEqual([{ requestId: "R1", reason: "no_capacity" }]);
  });

  it("allows an exact fit and counts existing assignments", () => {
    const exact = assign([agent("A1", ["api"], 3)], [req({ id: "R1", effortPoints: 3 })]);
    expect(exact).toEqual([{ requestId: "R1", agentId: "A1" }]);

    const over = assign(
      [agent("A1", ["api"], 4)],
      [
        req({ id: "R1", effortPoints: 3, assignedAgentId: "A1" }),
        req({ id: "R2", effortPoints: 2 }),
      ],
    );
    expect(over).toEqual([{ requestId: "R2", reason: "no_capacity" }]);
  });

  it("picks the agent with the most capacity left", () => {
    const decisions = assign(
      [agent("A1", ["api"], 3), agent("A2", ["api"], 5), agent("A3", ["api"], 4)],
      [req({ id: "R1", effortPoints: 2 })],
    );
    expect(decisions).toEqual([{ requestId: "R1", agentId: "A2" }]);
  });

  it("breaks capacity ties by lowest agent id", () => {
    const decisions = assign(
      [agent("A10", ["api"], 4), agent("A9", ["api"], 4), agent("A3", ["api"], 4)],
      [req({ id: "R1", effortPoints: 1 })],
    );
    expect(decisions).toEqual([{ requestId: "R1", agentId: "A3" }]);
  });

  it("processes by priority, then createdAt, then id", () => {
    const agents = [agent("A1", ["api"], 1)];
    const early = "2026-11-10T09:00:00.000Z";
    const late = "2026-11-10T10:00:00.000Z";

    const byPriority = assign(agents, [
      req({ id: "R1", priority: 2, createdAt: early }),
      req({ id: "R2", priority: 1, createdAt: late }),
    ]);
    expect(byPriority[0]).toEqual({ requestId: "R2", agentId: "A1" });

    const byCreated = assign(agents, [
      req({ id: "R1", priority: 1, createdAt: late }),
      req({ id: "R2", priority: 1, createdAt: early }),
    ]);
    expect(byCreated[0]).toEqual({ requestId: "R2", agentId: "A1" });

    const byId = assign(agents, [
      req({ id: "R10", priority: 1, createdAt: early }),
      req({ id: "R9", priority: 1, createdAt: early }),
    ]);
    expect(byId[0]).toEqual({ requestId: "R9", agentId: "A1" });
  });
});

describe("runAssignment on the seed data", () => {
  it("assigns six requests and explains the other three", () => {
    const db = openDb(":memory:");
    const summary = runAssignment(db);

    expect(summary.assignedCount).toBe(6);
    expect(summary.assigned).toEqual([
      { requestId: "R101", agentId: "A2" },
      { requestId: "R103", agentId: "A3" },
      { requestId: "R102", agentId: "A1" },
      { requestId: "R107", agentId: "A1" },
      { requestId: "R104", agentId: "A2" },
      { requestId: "R109", agentId: "A2" },
    ]);
    expect(summary.unassigned).toEqual([
      { requestId: "R105", reason: "no_matching_skill" },
      { requestId: "R106", reason: "no_capacity" },
      { requestId: "R108", reason: "no_capacity" },
    ]);
    db.close();
  });

  it("leaves the state unchanged when run a second time", () => {
    const db = openDb(":memory:");
    runAssignment(db);
    const before = listRequests(db);

    const second = runAssignment(db);
    expect(second.assignedCount).toBe(0);
    expect(second.unassigned.map((u) => u.requestId)).toEqual(["R105", "R106", "R108"]);
    expect(listRequests(db)).toEqual(before);
    db.close();
  });

  it("only places new requests on a rerun and keeps old assignments", () => {
    const db = openDb(":memory:");
    runAssignment(db);
    const before = listRequests(db).filter((r) => r.assignedAgentId);

    // after the first run A1 has 0 left and A3 has 1, so only a 1-point ui request fits
    const small = createRequest(db, { title: "Fix tooltip", priority: 1, skill: "ui", effortPoints: 1 });
    const large = createRequest(db, { title: "Redo settings page", priority: 1, skill: "ui", effortPoints: 2 });
    const summary = runAssignment(db);

    expect(summary.assigned).toEqual([{ requestId: small.id, agentId: "A3" }]);
    expect(summary.unassigned).toContainEqual({ requestId: large.id, reason: "no_capacity" });

    const after = listRequests(db).filter((r) => r.assignedAgentId && r.id !== small.id);
    expect(after).toEqual(before);
    db.close();
  });
});
