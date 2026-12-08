import { getAuthUser, getProfile, getSupabaseAdmin, isActiveClient, jsonError } from "@/lib/supabase-server";
import { countSeatsTaken, getEventBySlug } from "@/lib/events/leaderboard";
import { eventPhase, priceFor } from "@/lib/events/utils";
import { parseGoalInput } from "@/lib/events/transformation";

/**
 * POST /api/events/[slug]/join
 * The price is ALWAYS calculated here on the server — never sent from the browser.
 * Free (or 100% client discount) → active immediately.
 * Paid → pending_payment until the coach confirms payment.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await getAuthUser();
    if (!user) return jsonError("Please log in or create an account first.", 401);

    const { slug } = await params;
    const admin = getSupabaseAdmin();
    const event = await getEventBySlug(admin, slug);
    if (!event || event.status !== "published") return jsonError("Event not found", 404);
    if (eventPhase(event) === "ended") return jsonError("This event has already ended.", 400);

    const profile = await getProfile(user.id);
    if (!profile) return jsonError("Profile not found.", 404);
    if (profile.role === "coach") return jsonError("Coaches can't join their own events 😄", 400);

    const { data: existing } = await admin
      .from("event_participants")
      .select("*")
      .eq("event_id", event.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (existing && existing.status !== "withdrawn" && existing.status !== "rejected") {
      return Response.json({ success: true, participant: existing, alreadyJoined: true });
    }

    if (event.capacity) {
      const taken = await countSeatsTaken(admin, event.id);
      if (taken >= event.capacity) return jsonError("Sorry — this event is full.", 409);
    }

    // Transformation events need a goal + starting weight at sign-up.
    const body = (await req.json().catch(() => ({}))) as { goal?: unknown; startWeight?: unknown };
    let goal: string | null = null;
    let startWeight: number | null = null;
    if (event.transformation_enabled) {
      const parsed = parseGoalInput(body.goal, body.startWeight);
      if ("error" in parsed) return jsonError(parsed.error, 400);
      ({ goal, startWeight } = parsed);
    }

    const isClient = isActiveClient(profile);
    const amountDue = priceFor(event, isClient);
    const status = amountDue === 0 ? "active" : "pending_payment";

    const { data: participant, error } = await admin
      .from("event_participants")
      .upsert(
        {
          event_id: event.id,
          user_id: user.id,
          status,
          is_client_at_join: isClient,
          amount_due: amountDue,
          payment_reference: null,
          goal,
          start_weight: startWeight,
          joined_at: new Date().toISOString(),
          approved_at: status === "active" ? new Date().toISOString() : null,
        },
        { onConflict: "event_id,user_id" },
      )
      .select()
      .single();

    if (error || !participant) {
      console.error("join insert error:", error);
      return jsonError("Could not join the event. Please try again.", 500);
    }

    return Response.json({ success: true, participant });
  } catch (err) {
    console.error("join error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
