"use client";

import { useEffect, useMemo, useState } from "react";
import { ApiError, fetchQueue, runAssignment } from "@/lib/client";
import { PRIORITY_LABEL } from "@/lib/labels";
import { PRIORITIES, type AgentWithLoad, type OpsRequest, type RunResult } from "@/lib/types";
import { AgentStrip } from "./AgentStrip";
import { RequestForm } from "./RequestForm";
import { RequestTable } from "./RequestTable";

type PriorityFilter = "all" | "1" | "2" | "3";
type StatusFilter = "all" | "assigned" | "unassigned";

type Notice = {
  tone: "success" | "info" | "error";
  text: string;
  details?: string[];
};

function summarizeRun(result: RunResult): Notice {
  const unassignedCount = result.unassigned.length;
  const details = result.unassigned.map((u) => `${u.requestId}: ${u.reason}`);

  if (result.assignedCount === 0 && unassignedCount === 0) {
    return { tone: "info", text: "No pending requests to assign." };
  }

  if (result.assignedCount === 0) {
    return {
      tone: "info",
      text: `No new assignments made. ${unassignedCount} ${unassignedCount === 1 ? "request remains" : "requests remain"} unassigned.`,
      details,
    };
  }

  const assignedWord = result.assignedCount === 1 ? "request" : "requests";
  const tail =
    unassignedCount > 0
      ? ` ${unassignedCount} ${unassignedCount === 1 ? "remains" : "remain"} unassigned.`
      : " All requests are now assigned.";

  return {
    tone: "success",
    text: `Assigned ${result.assignedCount} ${assignedWord}.${tail}`,
    details: unassignedCount > 0 ? details : undefined,
  };
}

export function OpsQueue() {
  const [agents, setAgents] = useState<AgentWithLoad[]>([]);
  const [requests, setRequests] = useState<OpsRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  async function loadQueue() {
    setLoadError(null);
    try {
      const data = await fetchQueue();
      setAgents(data.agents);
      setRequests(data.requests);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : "Failed to load queue.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetchQueue()
      .then((data) => {
        if (!active) return;
        setAgents(data.agents);
        setRequests(data.requests);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof ApiError ? err.message : "Failed to load queue.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleRun() {
    setRunning(true);
    setNotice(null);
    try {
      const result = await runAssignment();
      setNotice(summarizeRun(result));
      await loadQueue();
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof ApiError ? err.message : "Failed to run assignment.",
      });
    } finally {
      setRunning(false);
    }
  }

  async function handleCreated(created: OpsRequest) {
    setNotice({
      tone: "success",
      text: `Added ${created.id} (${created.title}). Run assignment to place it.`,
    });
    await loadQueue();
  }

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      if (priorityFilter !== "all" && r.priority !== Number(priorityFilter)) {
        return false;
      }
      if (statusFilter === "assigned" && !r.assignedAgentId) {
        return false;
      }
      if (statusFilter === "unassigned" && r.assignedAgentId) {
        return false;
      }
      return true;
    });
  }, [requests, priorityFilter, statusFilter]);

  const counts = useMemo(() => {
    const assigned = requests.filter((r) => r.assignedAgentId).length;
    return { total: requests.length, assigned, unassigned: requests.length - assigned };
  }, [requests]);

  const hasFilters = priorityFilter !== "all" || statusFilter !== "all";

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Ops Queue</h1>
          <p className="page-subtitle">
            {loading
              ? "Loading queue..."
              : `${counts.total} requests · ${counts.assigned} assigned · ${counts.unassigned} unassigned`}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleRun}
          disabled={loading || running || Boolean(loadError)}
        >
          {running ? "Running..." : "Run assignment"}
        </button>
      </header>

      {notice && (
        <div
          className={`notice notice-${notice.tone}`}
          role={notice.tone === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          <p className="notice-text">{notice.text}</p>
          {notice.details && notice.details.length > 0 && (
            <p className="notice-details">{notice.details.join(" · ")}</p>
          )}
        </div>
      )}

      {loadError ? (
        <div className="panel state-box" role="alert">
          <p>{loadError}</p>
          <button type="button" className="btn btn-secondary" onClick={loadQueue}>
            Retry
          </button>
        </div>
      ) : (
        <>
          {agents.length > 0 && <AgentStrip agents={agents} />}

          <div className="layout">
            <section className="panel queue-panel" aria-label="Requests queue">
              <div className="toolbar">
                <div className="filters">
                  <label className="filter-group">
                    <span>Priority</span>
                    <select
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
                    >
                      <option value="all">All</option>
                      {PRIORITIES.map((p) => (
                        <option key={p} value={String(p)}>
                          P{p} {PRIORITY_LABEL[p]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="filter-group">
                    <span>Assignment</span>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                    >
                      <option value="all">All</option>
                      <option value="assigned">Assigned</option>
                      <option value="unassigned">Unassigned</option>
                    </select>
                  </label>

                  {hasFilters && (
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => {
                        setPriorityFilter("all");
                        setStatusFilter("all");
                      }}
                    >
                      Reset
                    </button>
                  )}
                </div>

                {!loading && (
                  <span className="filter-count">
                    Showing {filteredRequests.length} of {requests.length}
                  </span>
                )}
              </div>

              {loading ? (
                <p className="state-msg">Loading requests...</p>
              ) : filteredRequests.length === 0 ? (
                <p className="state-msg">
                  {hasFilters
                    ? "No requests match the current filters."
                    : "No requests in the queue yet."}
                </p>
              ) : (
                <RequestTable requests={filteredRequests} agents={agents} />
              )}
            </section>

            <aside>
              <RequestForm onCreated={handleCreated} />
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
