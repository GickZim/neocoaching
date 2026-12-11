import { getAuthUser, getProfile, getSupabaseAdmin, isActiveClient, jsonError } from "@/lib/supabase-server";
import { getEventBySlug } from "@/lib/events/leaderboard";
import { findPartnerByCode } from "@/lib/events/referrals";
import { priceWithCode } from "@/lib/events/utils";

/**
 * POST { code } → checks a referral code for this event and returns the price
 * the visitor would pay. Works for logged-out visitors too (priced as a
 * non-client). Never reveals who owns the code.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const admin = getSupabaseAdmin();
    const event = await getEventBySlug(admin, slug);
    if (!event || event.status !== "published") return jsonError("Event not found", 404);

    const body = (await req.json().catch(() => ({}))) as { code?: unknown };
    const partner = await findPartnerByCode(admin, body.code, event.id);
    if (!partner) return jsonError("That code isn't valid for this event.", 404);

    const user = await getAuthUser();
    const profile = user ? await getProfile(user.id) : null;
    if (partner.user_id && user && partner.user_id === user.id) {
      return jsonError("You can't use your own code.", 400);
    }

    const isClient = isActiveClient(profile);
    const priced = priceWithCode(event, isClient, partner.discount_percent);
    return Response.json({
      success: true,
      code: partner.code,
      codePercent: partner.discount_percent,
      percent: priced.percent,
      price: priced.price,
      // true when the client discount is already as good or better than the code
      codeNotNeeded: priced.source !== "code",
    });
  } catch (err) {
    console.error("validate-code error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
