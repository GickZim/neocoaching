import type { EventPhase, EventType, NeoEvent } from "./types";

/** Dates are compared as YYYY-MM-DD strings in UTC, matching how
 *  daily_tracking.tracking_date and workout_sessions.logged_date are saved. */
export function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split("T")[0];
}

export function daysBetween(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00Z`).getTime();
  const b = new Date(`${to}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function eventTotalDays(e: Pick<NeoEvent, "start_date" | "end_date">) {
  return daysBetween(e.start_date, e.end_date) + 1;
}

export function eventPhase(
  e: Pick<NeoEvent, "start_date" | "end_date">,
  today = todayStr(),
): EventPhase {
  if (today < e.start_date) return "upcoming";
  if (today > e.end_date) return "ended";
  return "live";
}

/** 1-based day of the event, clamped to [0, totalDays]. 0 = not started. */
export function eventDayNumber(
  e: Pick<NeoEvent, "start_date" | "end_date">,
  today = todayStr(),
): number {
  const total = eventTotalDays(e);
  const n = daysBetween(e.start_date, today) + 1;
  return Math.max(0, Math.min(total, n));
}

type PriceFields = Pick<
  NeoEvent,
  "price_non_client" | "client_discount_percent" | "early_bird_percent" | "early_bird_ends"
>;

/** Early-bird discount that applies today (0 when off or expired). The end date
 *  is the LAST day of the offer. */
export function earlyBirdPercent(
  e: Pick<NeoEvent, "early_bird_percent" | "early_bird_ends">,
  today = todayStr(),
): number {
  if (!e.early_bird_percent) return 0;
  if (e.early_bird_ends && today > e.early_bird_ends) return 0;
  return e.early_bird_percent;
}

const round2 = (n: number) => Math.max(0, Math.round(n * 100) / 100);

/** What a non-client pays right now: base price minus the early-bird discount. */
export function earlyBirdPrice(e: PriceFields, today = todayStr()): number {
  const base = Number(e.price_non_client) || 0;
  return round2(base * (1 - earlyBirdPercent(e, today) / 100));
}

/** Price with an optional referral code, calculated in this order:
 *  1) early-bird discount (everyone), then
 *  2) the BIGGER of the client discount or the code discount, taken off the
 *     early-bird price. Client and code discounts never stack. */
export function priceWithCode(
  e: PriceFields,
  isClient: boolean,
  codePercent: number | null,
  today = todayStr(),
): { price: number; percent: number; source: "none" | "client" | "code"; earlyBird: number } {
  const earlyBird = earlyBirdPercent(e, today);
  const afterEarly = earlyBirdPrice(e, today);
  const clientPct = isClient ? e.client_discount_percent : 0;
  const codePct = codePercent ?? 0;
  const percent = Math.max(clientPct, codePct);
  const source = codePct > clientPct ? "code" : clientPct > 0 ? "client" : "none";
  return { price: round2(afterEarly * (1 - percent / 100)), percent, source, earlyBird };
}

/** Price this person pays (early bird first, then the client discount). */
export function priceFor(e: PriceFields, isClient: boolean, today = todayStr()): number {
  return priceWithCode(e, isClient, null, today).price;
}

/** Short text for the early-bird offer, or null when it isn't running. */
export function earlyBirdBanner(
  e: Pick<NeoEvent, "early_bird_percent" | "early_bird_ends" | "early_bird_label">,
  today = todayStr(),
): string | null {
  const pct = earlyBirdPercent(e, today);
  if (!pct) return null;
  const label = e.early_bird_label?.trim() || "Early bird";
  const until = e.early_bird_ends
    ? ` until ${new Date(`${e.early_bird_ends}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`
    : "";
  return `${label}: ${pct}% off${until}`;
}

export function formatMoney(amount: number, currency = "USD"): string {
  if (amount === 0) return "Free";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatDateRange(start: string, end: string): string {
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", timeZone: "UTC" };
  const s = new Date(`${start}T00:00:00Z`);
  const e = new Date(`${end}T00:00:00Z`);
  const year = e.toLocaleDateString("en-US", { year: "numeric", timeZone: "UTC" });
  return `${s.toLocaleDateString("en-US", opts)} – ${e.toLocaleDateString("en-US", opts)}, ${year}`;
}

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  challenge: "Challenge",
  run_club: "Run Club",
  bootcamp: "Bootcamp",
  workshop: "Workshop",
};

/** "Tendai Moyo" → full: "Tendai M.", initials: "T.M." */
export function displayName(fullName: string | null, mode: "full" | "initials"): string {
  const parts = (fullName || "Athlete").trim().split(/\s+/);
  if (mode === "initials") return parts.map((p) => `${p[0]?.toUpperCase()}.`).join("").slice(0, 6);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
}

export function initialsOf(fullName: string | null): string {
  return (fullName || "A")
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60);
}
