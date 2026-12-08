import { getAuthUser, getSupabaseAdmin, jsonError } from "@/lib/supabase-server";
import { getEventBySlug } from "@/lib/events/leaderboard";

/** PATCH { displayMode: "full" | "initials" } — leaderboard privacy toggle. */
export async function PATCH(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await getAuthUser();
    if (!user) return jsonError("Unauthorized", 401);

    const body = (await req.json().catch(() => ({}))) as { displayMode?: unknown };
    if (body.displayMode !== "full" && body.displayMode !== "initials") {
      return jsonError("Invalid display mode", 400);
    }

    const { slug } = await params;
    const admin = getSupabaseAdmin();
    const event = await getEventBySlug(admin, slug);
    if (!event) return jsonError("Event not found", 404);

    const { error } = await admin
      .from("event_participants")
      .update({ display_mode: body.displayMode })
      .eq("event_id", event.id)
      .eq("user_id", user.id);

    if (error) return jsonError("Could not update preference.", 500);
    return Response.json({ success: true });
  } catch (err) {
    console.error("preferences error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
