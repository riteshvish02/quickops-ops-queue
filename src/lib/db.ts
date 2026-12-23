import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import seed from "../../seed.json";
import { assign } from "./assignment";
import type { Agent, NewRequestInput, OpsRequest, UnassignedReason } from "./types";

export type DB = Database.Database;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    skills TEXT NOT NULL,
    capacity_points INTEGER NOT NULL CHECK (capacity_points >= 0)
  );

  CREATE TABLE IF NOT EXISTS requests (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    priority INTEGER NOT NULL CHECK (priority IN (1, 2, 3)),
    created_at TEXT NOT NULL,
    skill TEXT NOT NULL CHECK (skill IN ('api', 'ui', 'data', 'security')),
    effort_points INTEGER NOT NULL CHECK (effort_points BETWEEN 1 AND 5),
    assigned_agent_id TEXT REFERENCES agents(id),
    unassigned_reason TEXT CHECK (unassigned_reason IN ('no_matching_skill', 'no_capacity')),
    CHECK (assigned_agent_id IS NULL OR unassigned_reason IS NULL)
  );
`;

export function openDb(file: string): DB {
  if (file !== ":memory:") {
    fs.mkdirSync(path.dirname(file), { recursive: true });
  }
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  seedIfEmpty(db);
  return db;
}

// Only seeds a brand new database, so restarts keep whatever was added or assigned.
function seedIfEmpty(db: DB) {
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM agents").get() as { n: number };
  if (n > 0) return;

  const insertAgent = db.prepare(
    "INSERT INTO agents (id, name, skills, capacity_points) VALUES (?, ?, ?, ?)",
  );
  const insertRequest = db.prepare(
    `INSERT INTO requests (id, title, priority, created_at, skill, effort_points)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );

  db.transaction(() => {
    for (const a of seed.agents) {
      insertAgent.run(a.id, a.name, JSON.stringify(a.skills), a.capacityPoints);
    }
    for (const r of seed.requests) {
      // normalise to full ISO so created_at sorts the same way as server-generated ones
      const createdAt = new Date(r.createdAt).toISOString();
      insertRequest.run(r.id, r.title, r.priority, createdAt, r.skill, r.effortPoints);
    }
  })();
}

let instance: DB | undefined;

export function getDb(): DB {
  if (!instance) {
    const file = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "quickops.db");
    instance = openDb(file);
  }
  return instance;
}

interface AgentRow {
  id: string;
  name: string;
  skills: string;
  capacity_points: number;
}

interface RequestRow {
  id: string;
  title: string;
  priority: number;
  created_at: string;
  skill: string;
  effort_points: number;
  assigned_agent_id: string | null;
  unassigned_reason: string | null;
}

function toAgent(row: AgentRow): Agent {
  return {
    id: row.id,
    name: row.name,
    skills: JSON.parse(row.skills),
    capacityPoints: row.capacity_points,
  };
}

function toRequest(row: RequestRow): OpsRequest {
  return {
    id: row.id,
    title: row.title,
    priority: row.priority as OpsRequest["priority"],
    createdAt: row.created_at,
    skill: row.skill as OpsRequest["skill"],
    effortPoints: row.effort_points,
    assignedAgentId: row.assigned_agent_id,
    unassignedReason: row.unassigned_reason as OpsRequest["unassignedReason"],
  };
}

export function listAgents(db: DB): Agent[] {
  const rows = db.prepare("SELECT * FROM agents ORDER BY id").all() as AgentRow[];
  return rows.map(toAgent);
}

export function listRequests(db: DB): OpsRequest[] {
  const rows = db
    .prepare("SELECT * FROM requests ORDER BY priority, created_at, id")
    .all() as RequestRow[];
  return rows.map(toRequest);
}

export function getRequest(db: DB, id: string): OpsRequest | undefined {
  const row = db.prepare("SELECT * FROM requests WHERE id = ?").get(id) as RequestRow | undefined;
  return row && toRequest(row);
}

// IDs continue the seed's R-number sequence (R110, R111, ...).
function nextRequestId(db: DB): string {
  const { maxNum } = db
    .prepare("SELECT MAX(CAST(SUBSTR(id, 2) AS INTEGER)) AS maxNum FROM requests WHERE id LIKE 'R%'")
    .get() as { maxNum: number | null };
  return `R${(maxNum ?? 100) + 1}`;
}

export function createRequest(db: DB, input: NewRequestInput, now = new Date()): OpsRequest {
  const insert = db.transaction(() => {
    const id = nextRequestId(db);
    db.prepare(
      `INSERT INTO requests (id, title, priority, created_at, skill, effort_points)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(id, input.title, input.priority, now.toISOString(), input.skill, input.effortPoints);
    return id;
  });
  return getRequest(db, insert())!;
}

export interface AssignmentSummary {
  assignedCount: number;
  assigned: { requestId: string; agentId: string }[];
  unassigned: { requestId: string; reason: UnassignedReason }[];
}

// Read, decide and write in one transaction so two runs can't interleave.
export function runAssignment(db: DB): AssignmentSummary {
  return db.transaction(() => {
    const decisions = assign(listAgents(db), listRequests(db));

    const setAgent = db.prepare(
      "UPDATE requests SET assigned_agent_id = ?, unassigned_reason = NULL WHERE id = ? AND assigned_agent_id IS NULL",
    );
    const setReason = db.prepare(
      "UPDATE requests SET unassigned_reason = ? WHERE id = ? AND assigned_agent_id IS NULL",
    );

    const summary: AssignmentSummary = { assignedCount: 0, assigned: [], unassigned: [] };
    for (const d of decisions) {
      if ("agentId" in d) {
        setAgent.run(d.agentId, d.requestId);
        summary.assigned.push(d);
      } else {
        setReason.run(d.reason, d.requestId);
        summary.unassigned.push(d);
      }
    }
    summary.assignedCount = summary.assigned.length;
    return summary;
  })();
}
