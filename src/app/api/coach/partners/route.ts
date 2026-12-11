import { coachGuard, getSupabaseAdmin, jsonError } from "@/lib/supabase-server";
import {
  DEFAULT_DISCOUNT,
  findUserIdByEmail,
  isValidCode,
  normalizeCode,
  randomSuffix,
  suggestCode,
} from "@/lib/events/referrals";
import type { EventPartner, PartnerKind, PartnerStats } from "@/lib/events/types";

/** GET → all partners with their referral stats. Coach only. */
export async function GET() {
  try {
    const denied = await coachGuard();
    if (denied) return denied;
    const admin = getSupabaseAdmin();

    const [{ data: partners }, { data: rows }] = await Promise.all([
      admin.from("event_partners").select("*").order("created_at", { ascending: false }),
      admin
        .from("event_participants")
        .select("partner_id, status, amount_due, list_price")
        .not("partner_id", "is", null),
    ]);

    const stats = new Map<string, PartnerStats>();
    for (const r of rows ?? []) {
      if (!r.partner_id || ["withdrawn", "rejected"].includes(r.status)) continue;
      const s = stats.get(r.partner_id) ?? { signups: 0, paid: 0, revenue: 0, discountGiven: 0 };
      s.signups += 1;
      if (r.status === "active") {
        s.paid += 1;
        s.revenue += Number(r.amount_due) || 0;
        s.discountGiven += Math.max(0, (Number(r.list_price) || 0) - (Number(r.amount_due) || 0));
      }
      stats.set(r.partner_id, s);
    }

    // Show which email each partner's account is linked to.
    const linkedIds = ((partners ?? []) as EventPartner[]).map((p) => p.user_id).filter((v): v is string => Boolean(v));
    const emails = new Map<string, string | null>();
    if (linkedIds.length) {
      const { data: profs } = await admin.from("profiles").select("id, email").in("id", linkedIds);
      for (const pr of profs ?? []) emails.set(pr.id, pr.email);
    }

    const empty: PartnerStats = { signups: 0, paid: 0, revenue: 0, discountGiven: 0 };
    return Response.json({
      success: true,
      partners: ((partners ?? []) as EventPartner[]).map((p) => ({
        ...p,
        account_email: p.user_id ? emails.get(p.user_id) ?? null : null,
        stats: stats.get(p.id) ?? empty,
      })),
    });
  } catch (err) {
    console.error("partners list error:", err);
    return jsonError("Something went wrong.", 500);
  }
}

/** POST → create a partner. The code is generated unless the coach typed one. */
export async function POST(req: Request) {
  try {
    const denied = await coachGuard();
    if (denied) return denied;
    const admin = getSupabaseAdmin();

    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const name = typeof b.name === "string" ? b.name.trim().slice(0, 80) : "";
    if (!name) return jsonError("Please enter a name.", 400);
    const kind: PartnerKind = b.kind === "creator" ? "creator" : "ambassador";

    const percent = b.discountPercent === undefined || b.discountPercent === ""
      ? DEFAULT_DISCOUNT[kind]
      : Number(b.discountPercent);
    if (!Number.isInteger(percent) || percent < 1 || percent > 100) {
      return jsonError("Discount must be a whole number from 1 to 100.", 400);
    }

    const typed = normalizeCode(b.code);
    if (b.code && !isValidCode(typed)) return jsonError("Code must be 3–24 letters, numbers or dashes.", 400);

    // Link the partner's own account (for free entry) — resolved here by the coach.
    let userId: string | null = null;
    let warning: string | null = null;
    const email = typeof b.accountEmail === "string" ? b.accountEmail.trim().toLowerCase() : "";
    if (email) {
      userId = await findUserIdByEmail(admin, email);
      if (!userId) warning = `No account found for ${email} yet — once they've signed up, open their card and click Link.`;
    }

    const row = {
      name,
      kind,
      discount_percent: percent,
      free_entry: b.freeEntry === undefined ? kind === "ambassador" : Boolean(b.freeEntry),
      user_id: userId,
      event_id: typeof b.eventId === "string" && b.eventId ? b.eventId : null,
      contact: typeof b.contact === "string" ? b.contact.trim().slice(0, 120) || null : null,
      notes: typeof b.notes === "string" ? b.notes.trim().slice(0, 1000) || null : null,
    };

    let candidate = typed || suggestCode(name, percent);
    for (let attempt = 0; attempt < 6; attempt++) {
      const { data, error } = await admin.from("event_partners").insert({ ...row, code: candidate }).select().single();
      if (!error) return Response.json({ success: true, partner: data, warning });
      if (error.code !== "23505") {
        console.error("partner insert error:", error);
        return jsonError("Could not create the partner.", 500);
      }
      if (typed) return jsonError("That code is already taken — try another.", 409);
      candidate = `${suggestCode(name, percent)}${randomSuffix()}`.slice(0, 24);
    }
    return jsonError("Could not generate a unique code. Try typing one yourself.", 409);
  } catch (err) {
    console.error("partner create error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
