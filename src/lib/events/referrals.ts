/**
 * Server-side helpers for ambassador / creator referral codes.
 * Imported only by route handlers (uses the service-role client passed in).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EventPartner, PartnerKind } from "./types";

/** Default discount when the coach doesn't type one. */
export const DEFAULT_DISCOUNT: Record<PartnerKind, number> = { ambassador: 15, creator: 10 };

/** "  tendai-15 " → "TENDAI-15". Returns "" when nothing usable is left. */
export function normalizeCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);
}

export function isValidCode(code: string): boolean {
  return /^[A-Z0-9-]{3,24}$/.test(code);
}

/** Active partner with this code that applies to the given event, or null. */
export async function findPartnerByCode(
  admin: SupabaseClient,
  rawCode: unknown,
  eventId: string,
): Promise<EventPartner | null> {
  const code = normalizeCode(rawCode);
  if (!isValidCode(code)) return null;
  const { data } = await admin.from("event_partners").select("*").eq("code", code).eq("active", true).maybeSingle();
  const partner = data as EventPartner | null;
  if (!partner) return null;
  if (partner.event_id && partner.event_id !== eventId) return null;
  return partner;
}

/** The partner record linked to this logged-in user (for free entry), if it applies to the event. */
export async function findFreeEntryPartner(
  admin: SupabaseClient,
  userId: string,
  eventId: string,
): Promise<EventPartner | null> {
  const { data } = await admin
    .from("event_partners")
    .select("*")
    .eq("user_id", userId)
    .eq("active", true)
    .eq("free_entry", true);
  const list = (data ?? []) as EventPartner[];
  return list.find((p) => !p.event_id || p.event_id === eventId) ?? null;
}

/** Suggest a code like TENDAI15 from the partner's name and discount. */
export function suggestCode(name: string, percent: number): string {
  const first = name.trim().split(/\s+/)[0]?.toUpperCase().replace(/[^A-Z0-9]/g, "") ?? "";
  const base = (first.length >= 3 ? first : "NEO").slice(0, 14);
  return `${base}${percent}`;
}

export function randomSuffix(): string {
  return Math.random().toString(36).replace(/[^a-z0-9]/g, "").slice(0, 2).toUpperCase().padEnd(2, "X");
}

/**
 * Find a user's id from their email. Checks the profiles table first, then
 * falls back to the auth users list (covers accounts whose profile has no
 * email saved). Returns null when nobody has that email.
 */
export async function findUserIdByEmail(admin: SupabaseClient, rawEmail: string): Promise<string | null> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return null;

  const { data } = await admin.from("profiles").select("id").ilike("email", email.replace(/([\\%_])/g, "\\$1")).maybeSingle();
  if (data?.id) return data.id as string;

  for (let page = 1; page <= 10; page++) {
    const { data: list, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !list?.users.length) break;
    const hit = list.users.find((u) => u.email?.toLowerCase() === email);
    if (hit) return hit.id;
    if (list.users.length < 200) break;
  }
  return null;
}
