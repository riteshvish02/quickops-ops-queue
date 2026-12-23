import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRequest, listAgents, listRequests, openDb } from "@/lib/db";

let dir: string;
let file: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "quickops-"));
  file = path.join(dir, "test.db");
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("database", () => {
  it("loads the seed on first run with everything unassigned", () => {
    const db = openDb(file);
    expect(listAgents(db).map((a) => a.id)).toEqual(["A1", "A2", "A3"]);

    const requests = listRequests(db);
    expect(requests).toHaveLength(9);
    expect(requests.every((r) => r.assignedAgentId === null && r.unassignedReason === null)).toBe(
      true,
    );
    db.close();
  });

  it("keeps new requests after a restart and does not seed again", () => {
    const first = openDb(file);
    const created = createRequest(first, {
      title: "Rotate API keys",
      priority: 2,
      skill: "security",
      effortPoints: 2,
    });
    first.close();

    const second = openDb(file);
    const requests = listRequests(second);
    expect(requests).toHaveLength(10);
    expect(requests.find((r) => r.id === created.id)?.title).toBe("Rotate API keys");
    expect(listAgents(second)).toHaveLength(3);
    second.close();
  });

  it("generates the next id and a server-side createdAt", () => {
    const db = openDb(file);
    const now = new Date("2026-12-01T12:00:00Z");
    const a = createRequest(db, { title: "First", priority: 1, skill: "api", effortPoints: 1 }, now);
    const b = createRequest(db, { title: "Second", priority: 1, skill: "api", effortPoints: 1 }, now);

    expect(a.id).toBe("R110");
    expect(b.id).toBe("R111");
    expect(a.createdAt).toBe("2026-12-01T12:00:00.000Z");
    db.close();
  });
});
