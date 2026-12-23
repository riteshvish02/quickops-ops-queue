import type { AgentWithLoad } from "@/lib/types";

export function AgentStrip({ agents }: { agents: AgentWithLoad[] }) {
  return (
    <ul className="agents" aria-label="Agent capacity">
      {agents.map((a) => (
        <li key={a.id} className="agent">
          <div className="agent-head">
            <span className="agent-name">{a.name}</span>
            <span className="agent-id">{a.id}</span>
          </div>
          <div className="agent-skills">{a.skills.join(", ")}</div>
          <div
            className="slots"
            role="img"
            aria-label={`${a.usedPoints} of ${a.capacityPoints} points used`}
          >
            {Array.from({ length: a.capacityPoints }, (_, i) => (
              <span key={i} className={i < a.usedPoints ? "slot used" : "slot"} />
            ))}
          </div>
          <div className="agent-free">
            {a.remainingPoints} of {a.capacityPoints} free
          </div>
        </li>
      ))}
    </ul>
  );
}
