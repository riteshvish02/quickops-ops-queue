import { createRequest, getDb, listRequests } from "@/lib/db";
import { jsonError, serverError } from "@/lib/http";
import { validateNewRequest } from "@/lib/validation";

export const runtime = "nodejs";

const STATUSES = ["all", "assigned", "unassigned"];

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const priority = params.get("priority");
  const status = params.get("status") ?? "all";

  if (priority !== null && !["1", "2", "3"].includes(priority)) {
    return jsonError(400, "invalid_filter", "priority must be 1, 2 or 3");
  }
  if (!STATUSES.includes(status)) {
    return jsonError(400, "invalid_filter", "status must be all, assigned or unassigned");
  }

  try {
    let requests = listRequests(getDb());
    if (priority) requests = requests.filter((r) => r.priority === Number(priority));
    if (status === "assigned") requests = requests.filter((r) => r.assignedAgentId);
    if (status === "unassigned") requests = requests.filter((r) => !r.assignedAgentId);
    return Response.json({ requests });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.includes("application/json")) {
    return jsonError(415, "unsupported_media_type", "Send the request as application/json");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "invalid_json", "Request body is not valid JSON");
  }

  const result = validateNewRequest(body);
  if (!result.ok) {
    return jsonError(422, "validation_failed", "Some fields are invalid", result.errors);
  }

  try {
    const created = createRequest(getDb(), result.value);
    return Response.json({ request: created }, { status: 201 });
  } catch (err) {
    return serverError(err);
  }
}
