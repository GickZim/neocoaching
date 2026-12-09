import { getAuthUser, getProfile, getSupabaseAdmin, jsonError } from "@/lib/supabase-server";

/**
 * DELETE { confirmName }
 * Coach-only. Permanently deletes an event and (via cascade) all its
 * participants. The typed name must match the event title exactly, checked
 * here on the server so it can't be skipped from the browser.
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser();
    if (!user) return jsonError("Unauthorized", 401);
    const profile = await getProfile(user.id);
    if (profile?.role !== "coach") return jsonError("Forbidden — coach access required", 403);

    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as { confirmName?: unknown };
    const confirmName = typeof body.confirmName === "string" ? body.confirmName.trim() : "";

    const admin = getSupabaseAdmin();
    const { data: event } = await admin.from("events").select("id, title").eq("id", id).maybeSingle();
    if (!event) return jsonError("Event not found", 404);

    if (confirmName !== event.title.trim()) {
      return jsonError("The name you typed doesn't match the event title.", 400);
    }

    const { error } = await admin.from("events").delete().eq("id", id);
    if (error) {
      console.error("delete event error:", error);
      return jsonError("Could not delete the event.", 500);
    }

    return Response.json({ success: true });
  } catch (err) {
    console.error("delete event error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
