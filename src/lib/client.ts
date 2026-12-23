import type { AgentWithLoad, NewRequestInput, OpsRequest, RunResult } from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiError("Could not reach the server. Check that it is running.", 0);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      data?.error?.message ?? `Request failed with status ${res.status}`,
      res.status,
      data?.error?.fields,
    );
  }
  return data as T;
}

export async function fetchQueue() {
  const [{ requests }, { agents }] = await Promise.all([
    call<{ requests: OpsRequest[] }>("/api/requests"),
    call<{ agents: AgentWithLoad[] }>("/api/agents"),
  ]);
  return { requests, agents };
}

export async function addRequest(input: NewRequestInput) {
  const { request } = await call<{ request: OpsRequest }>("/api/requests", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  return request;
}

export function runAssignment() {
  return call<RunResult>("/api/assignments/run", { method: "POST" });
}
