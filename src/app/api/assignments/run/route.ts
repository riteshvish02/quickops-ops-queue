import { getDb, runAssignment } from "@/lib/db";
import { serverError } from "@/lib/http";

export const runtime = "nodejs";

// Safe to call repeatedly: existing assignments are never changed, so a second
// run with no new requests returns assignedCount 0 and the same unassigned list.
export async function POST() {
  try {
    const summary = runAssignment(getDb());
    return Response.json({
      assignedCount: summary.assignedCount,
      assigned: summary.assigned,
      unassignedIds: summary.unassigned.map((u) => u.requestId),
      unassigned: summary.unassigned,
    });
  } catch (err) {
    return serverError(err);
  }
}
