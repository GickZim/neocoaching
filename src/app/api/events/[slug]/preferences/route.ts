import { getAuthUser, getSupabaseAdmin, jsonError } from "@/lib/supabase-server";
import { getEventBySlug } from "@/lib/events/leaderboard";
import { parseGoalInput } from "@/lib/events/transformation";
import { todayStr } from "@/lib/events/utils";

/**
 * PATCH { displayMode: "full" | "initials" }   — leaderboard privacy toggle
 * PATCH { goal, startWeight }                  — set transformation goal
 *
 * Goal + starting weight can be set by the participant before the event
 * starts, or once (if still empty) after it starts. After that only the coach
 * can change them, so nobody can move their baseline to farm points.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await getAuthUser();
    if (!user) return jsonError("Unauthorized", 401);

    const body = (await req.json().catch(() => ({}))) as {
      displayMode?: unknown;
      goal?: unknown;
      startWeight?: unknown;
    };

    const { slug } = await params;
    const admin = getSupabaseAdmin();
    const event = await getEventBySlug(admin, slug);
    if (!event) return jsonError("Event not found", 404);

    const updates: Record<string, unknown> = {};

    if (body.displayMode !== undefined) {
      if (body.displayMode !== "full" && body.displayMode !== "initials") {
        return jsonError("Invalid display mode", 400);
      }
      updates.display_mode = body.displayMode;
    }

    if (body.goal !== undefined) {
      if (!event.transformation_enabled) return jsonError("This event has no transformation scoring.", 400);

      const { data: me } = await admin
        .from("event_participants")
        .select("goal, start_weight")
        .eq("event_id", event.id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!me) return jsonError("You're not in this event.", 404);

      const started = todayStr() >= event.start_date;
      if (started && me.goal && me.start_weight !== null) {
        return jsonError("Your goal is locked now the challenge has started. Ask Coach Neo to change it.", 403);
      }

      const parsed = parseGoalInput(body.goal, body.startWeight);
      if ("error" in parsed) return jsonError(parsed.error, 400);
      updates.goal = parsed.goal;
      updates.start_weight = parsed.startWeight;
    }

    if (!Object.keys(updates).length) return jsonError("Nothing to update", 400);

    const { error } = await admin
      .from("event_participants")
      .update(updates)
      .eq("event_id", event.id)
      .eq("user_id", user.id);

    if (error) return jsonError("Could not update preference.", 500);
    return Response.json({ success: true });
  } catch (err) {
    console.error("preferences error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
