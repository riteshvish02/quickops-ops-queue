import { describe, expect, it } from "vitest";
import { GET as getAgents } from "@/app/api/agents/route";
import { POST as runAssignment } from "@/app/api/assignments/run/route";
import { GET as getRequests, POST as postRequest } from "@/app/api/requests/route";

// Route modules share one in-memory database for this file (DATABASE_PATH=:memory:),
// so the tests below run in order against the same state.

function post(body: string, contentType = "application/json") {
  return new Request("http://localhost/api/requests", {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
}

describe("API", () => {
  it("lists the seeded requests", async () => {
    const res = await getRequests(new Request("http://localhost/api/requests"));
    expect(res.status).toBe(200);
    const { requests } = await res.json();
    expect(requests).toHaveLength(9);
  });

  it("returns 400 for an invalid filter or malformed JSON", async () => {
    const badFilter = await getRequests(new Request("http://localhost/api/requests?priority=7"));
    expect(badFilter.status).toBe(400);
    expect((await badFilter.json()).error.code).toBe("invalid_filter");

    const badJson = await postRequest(post("{ title: "));
    expect(badJson.status).toBe(400);
    expect((await badJson.json()).error.code).toBe("invalid_json");
  });

  it("returns 422 with field errors for invalid input", async () => {
    const res = await postRequest(post(JSON.stringify({ title: "x", priority: 9 })));
    expect(res.status).toBe(422);
    const { error } = await res.json();
    expect(Object.keys(error.fields).sort()).toEqual(["effortPoints", "priority", "skill", "title"]);
  });

  it("creates a request with a server id and createdAt, ignoring client values", async () => {
    const res = await postRequest(
      post(
        JSON.stringify({
          id: "HACK",
          createdAt: "2000-01-01T00:00:00Z",
          title: "Audit access logs",
          priority: 1,
          skill: "security",
          effortPoints: 2,
        }),
      ),
    );
    expect(res.status).toBe(201);
    const { request } = await res.json();
    expect(request.id).toBe("R110");
    expect(request.createdAt).not.toBe("2000-01-01T00:00:00.000Z");
    expect(request.assignedAgentId).toBeNull();
  });

  it("runs assignment and is idempotent on a second call", async () => {
    const first = await (await runAssignment()).json();
    expect(first.assignedCount).toBe(6);
    expect(first.unassignedIds).toEqual(["R105", "R110", "R106", "R108"]);

    const second = await (await runAssignment()).json();
    expect(second.assignedCount).toBe(0);
    expect(second.unassignedIds).toEqual(first.unassignedIds);
  });

  it("filters by assignment status and reports agent load", async () => {
    const res = await getRequests(new Request("http://localhost/api/requests?status=unassigned"));
    const { requests } = await res.json();
    expect(requests.map((r: { id: string }) => r.id)).toEqual(["R105", "R110", "R106", "R108"]);

    const { agents } = await (await getAgents()).json();
    expect(agents.map((a: { remainingPoints: number }) => a.remainingPoints)).toEqual([0, 0, 1]);
  });
});
