import { coachGuard, getSupabaseAdmin, jsonError } from "@/lib/supabase-server";
import { isValidCode, normalizeCode } from "@/lib/events/referrals";
import type { PartnerDeliverable } from "@/lib/events/types";

function cleanDeliverables(raw: unknown): PartnerDeliverable[] | null {
  if (!Array.isArray(raw) || raw.length > 30) return null;
  const out: PartnerDeliverable[] = [];
  for (const d of raw) {
    if (!d || typeof d !== "object") return null;
    const { id, label, done } = d as Record<string, unknown>;
    if (typeof label !== "string" || !label.trim()) continue;
    out.push({
      id: typeof id === "string" && id ? id.slice(0, 40) : crypto.randomUUID(),
      label: label.trim().slice(0, 140),
      done: Boolean(done),
    });
  }
  return out;
}

/** PATCH → edit a partner (discount, code, active, deliverables, links…). Coach only. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await coachGuard();
    if (denied) return denied;
    const { id } = await params;
    const admin = getSupabaseAdmin();
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const updates: Record<string, unknown> = {};

    if (typeof b.name === "string") {
      const name = b.name.trim().slice(0, 80);
      if (!name) return jsonError("Name can't be empty.", 400);
      updates.name = name;
    }
    if (b.discountPercent !== undefined) {
      const pct = Number(b.discountPercent);
      if (!Number.isInteger(pct) || pct < 1 || pct > 100) return jsonError("Discount must be 1–100.", 400);
      updates.discount_percent = pct;
    }
    if (b.code !== undefined) {
      const code = normalizeCode(b.code);
      if (!isValidCode(code)) return jsonError("Code must be 3–24 letters, numbers or dashes.", 400);
      updates.code = code;
    }
    if (typeof b.active === "boolean") updates.active = b.active;
    if (typeof b.freeEntry === "boolean") updates.free_entry = b.freeEntry;
    if (b.eventId !== undefined) updates.event_id = typeof b.eventId === "string" && b.eventId ? b.eventId : null;
    if (typeof b.contact === "string") updates.contact = b.contact.trim().slice(0, 120) || null;
    if (typeof b.notes === "string") updates.notes = b.notes.trim().slice(0, 1000) || null;
    if (b.deliverables !== undefined) {
      const d = cleanDeliverables(b.deliverables);
      if (!d) return jsonError("Invalid deliverables.", 400);
      updates.deliverables = d;
    }
    if (typeof b.accountEmail === "string") {
      const email = b.accountEmail.trim().toLowerCase();
      if (!email) {
        updates.user_id = null;
      } else {
        const { data } = await admin.from("profiles").select("id").ilike("email", email).maybeSingle();
        if (!data) return jsonError("No account found with that email — they need to sign up first.", 404);
        updates.user_id = data.id;
      }
    }
    if (!Object.keys(updates).length) return jsonError("Nothing to update.", 400);

    const { data, error } = await admin.from("event_partners").update(updates).eq("id", id).select().maybeSingle();
    if (error) {
      if (error.code === "23505") return jsonError("That code is already taken — try another.", 409);
      console.error("partner update error:", error);
      return jsonError("Could not update the partner.", 500);
    }
    if (!data) return jsonError("Partner not found.", 404);
    return Response.json({ success: true, partner: data });
  } catch (err) {
    console.error("partner update error:", err);
    return jsonError("Something went wrong.", 500);
  }
}

/** DELETE → remove a partner. Past sign-ups keep the code text for the record. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await coachGuard();
    if (denied) return denied;
    const { id } = await params;
    const { error } = await getSupabaseAdmin().from("event_partners").delete().eq("id", id);
    if (error) {
      console.error("partner delete error:", error);
      return jsonError("Could not delete the partner.", 500);
    }
    return Response.json({ success: true });
  } catch (err) {
    console.error("partner delete error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
