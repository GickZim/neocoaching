import { getAuthUser, getProfile, getSupabaseAdmin, jsonError } from "@/lib/supabase-server";
import { parseGoalInput } from "@/lib/events/transformation";

/**
 * POST { participantId, action: "approve" | "reject" | "remove" | "reinstate" }
 * Coach-only: confirm payments and manage who's in an event.
 */
export async function POST(req: Request) {
  try {
    const user = await getAuthUser();
    if (!user) return jsonError("Unauthorized", 401);
    const profile = await getProfile(user.id);
    if (profile?.role !== "coach") return jsonError("Forbidden — coach access required", 403);

    const body = (await req.json().catch(() => ({}))) as { participantId?: unknown; action?: unknown };
    const participantId = typeof body.participantId === "string" ? body.participantId : "";
    const action = body.action;
    if (!participantId) return jsonError("participantId is required", 400);

    const updates: Record<string, string | number | null> = {};
    if (action === "transformation") {
      // Coach edits goal / starting weight, and can set verified final points.
      const t = body as {
        goal?: unknown;
        startWeight?: unknown;
        overridePoints?: unknown;
        note?: unknown;
      };
      if (t.goal !== undefined || t.startWeight !== undefined) {
        const parsed = parseGoalInput(t.goal, t.startWeight);
        if ("error" in parsed) return jsonError(parsed.error, 400);
        updates.goal = parsed.goal;
        updates.start_weight = parsed.startWeight;
      }
      if (t.overridePoints !== undefined) {
        if (t.overridePoints === null || t.overridePoints === "") {
          updates.transformation_override_points = null;
        } else {
          const pts = Number(t.overridePoints);
          if (!Number.isInteger(pts) || pts < 0 || pts > 5000) return jsonError("Points must be 0–5000.", 400);
          updates.transformation_override_points = pts;
        }
      }
      if (typeof t.note === "string") updates.transformation_note = t.note.trim().slice(0, 300) || null;
      if (!Object.keys(updates).length) return jsonError("Nothing to update", 400);
    } else if (action === "approve" || action === "reinstate") {
      updates.status = "active";
      updates.approved_at = new Date().toISOString();
    } else if (action === "reject") {
      updates.status = "rejected";
    } else if (action === "remove") {
      updates.status = "withdrawn";
    } else {
      return jsonError("Invalid action", 400);
    }

    const { data, error } = await getSupabaseAdmin()
      .from("event_participants")
      .update(updates)
      .eq("id", participantId)
      .select()
      .maybeSingle();

    if (error) {
      console.error("coach participant update error:", error);
      return jsonError("Could not update participant.", 500);
    }
    if (!data) return jsonError("Participant not found", 404);

    return Response.json({ success: true, participant: data });
  } catch (err) {
    console.error("coach participants error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
