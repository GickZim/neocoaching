import { Resend } from "resend";
import { getAuthUser, getProfile, getSupabaseAdmin, jsonError } from "@/lib/supabase-server";
import { getEventBySlug } from "@/lib/events/leaderboard";
import { formatMoney } from "@/lib/events/utils";

const resend = new Resend(process.env.RESEND_API_KEY);
const COACH_EMAIL = "wandileneo4@gmail.com";

function escapeHtml(v: unknown) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** POST { reference } — participant says "I've paid, here's my EcoCash/bank reference". */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await getAuthUser();
    if (!user) return jsonError("Unauthorized", 401);

    const body = (await req.json().catch(() => ({}))) as { reference?: unknown };
    const reference = typeof body.reference === "string" ? body.reference.trim() : "";
    if (reference.length < 3 || reference.length > 120) {
      return jsonError("Please enter a valid payment reference.", 400);
    }

    const { slug } = await params;
    const admin = getSupabaseAdmin();
    const event = await getEventBySlug(admin, slug);
    if (!event) return jsonError("Event not found", 404);

    const { data: participant, error } = await admin
      .from("event_participants")
      .update({ status: "payment_submitted", payment_reference: reference })
      .eq("event_id", event.id)
      .eq("user_id", user.id)
      .in("status", ["pending_payment", "payment_submitted"])
      .select()
      .maybeSingle();

    if (error) {
      console.error("payment update error:", error);
      return jsonError("Could not save your payment reference.", 500);
    }
    if (!participant) return jsonError("No pending payment found for this event.", 404);

    // Notify the coach — never blocks the response.
    try {
      const profile = await getProfile(user.id);
      await resend.emails.send({
        from: "NeoCoaching <onboarding@resend.dev>",
        to: [COACH_EMAIL],
        subject: `💰 Event payment to confirm — ${escapeHtml(event.title)}`,
        html: `
          <h2>Payment submitted</h2>
          <p><strong>Event:</strong> ${escapeHtml(event.title)}</p>
          <p><strong>Name:</strong> ${escapeHtml(profile?.full_name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(profile?.email)}</p>
          <p><strong>Amount due:</strong> ${escapeHtml(formatMoney(Number(participant.amount_due), event.currency))}</p>
          <p><strong>Reference:</strong> ${escapeHtml(reference)}</p>
          <p>Confirm it in your Coach Portal → Events → ${escapeHtml(event.title)}.</p>
        `,
      });
    } catch (emailErr) {
      console.error("payment email failed:", emailErr);
    }

    return Response.json({ success: true, participant });
  } catch (err) {
    console.error("payment error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
