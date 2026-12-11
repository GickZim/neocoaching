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

/** Price this person pays. Clients get `client_discount_percent` off
 *  (100 = free for clients). */
export function priceFor(
  e: Pick<NeoEvent, "price_non_client" | "client_discount_percent">,
  isClient: boolean,
): number {
  const base = Number(e.price_non_client) || 0;
  if (!isClient) return base;
  const discounted = base * (1 - e.client_discount_percent / 100);
  return Math.max(0, Math.round(discounted * 100) / 100);
}

/** Price with an optional referral code. Discounts never stack — the person
 *  gets whichever is bigger: the client discount or the code discount. */
export function priceWithCode(
  e: Pick<NeoEvent, "price_non_client" | "client_discount_percent">,
  isClient: boolean,
  codePercent: number | null,
): { price: number; percent: number; source: "none" | "client" | "code" } {
  const base = Number(e.price_non_client) || 0;
  const clientPct = isClient ? e.client_discount_percent : 0;
  const codePct = codePercent ?? 0;
  const percent = Math.max(clientPct, codePct);
  const price = Math.max(0, Math.round(base * (1 - percent / 100) * 100) / 100);
  const source = codePct > clientPct ? "code" : clientPct > 0 ? "client" : "none";
  return { price, percent, source };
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
