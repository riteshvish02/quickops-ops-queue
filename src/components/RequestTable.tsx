import { PRIORITY_LABEL, reasonText } from "@/lib/labels";
import type { AgentWithLoad, OpsRequest } from "@/lib/types";

interface RequestTableProps {
  requests: OpsRequest[];
  agents: AgentWithLoad[];
}

export function RequestTable({ requests, agents }: RequestTableProps) {
  const agentMap = new Map(agents.map((a) => [a.id, a]));

  return (
    <div className="table-wrap">
      <table className="req-table">
        <thead>
          <tr>
            <th>Request</th>
            <th>Priority</th>
            <th>Skill</th>
            <th>Effort</th>
            <th>Assignment</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((r) => {
            const agent = r.assignedAgentId ? agentMap.get(r.assignedAgentId) : undefined;
            return (
              <tr key={r.id}>
                <td className="col-req" data-label="Request">
                  <span className="req-id">{r.id}</span>
                  <span className="req-title">{r.title}</span>
                </td>
                <td data-label="Priority">
                  <span className={`badge priority-${r.priority}`}>
                    P{r.priority} {PRIORITY_LABEL[r.priority]}
                  </span>
                </td>
                <td data-label="Skill">
                  <span className="skill-tag">{r.skill}</span>
                </td>
                <td data-label="Effort" className="col-num">
                  {r.effortPoints} {r.effortPoints === 1 ? "pt" : "pts"}
                </td>
                <td data-label="Assignment" className="col-status">
                  {r.assignedAgentId ? (
                    <span className="assigned-text">
                      <strong>{agent ? agent.name : r.assignedAgentId}</strong>{" "}
                      <span className="muted">({r.assignedAgentId})</span>
                    </span>
                  ) : (
                    <span
                      className={
                        r.unassignedReason
                          ? `unassigned-text reason-${r.unassignedReason}`
                          : "unassigned-text reason-pending"
                      }
                    >
                      {r.unassignedReason && (
                        <code className="reason-code">{r.unassignedReason}</code>
                      )}
                      <span className="reason-detail">{reasonText(r)}</span>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
