/**
 * Tells Resend "someone joined a challenge" so the welcome-series automation
 * can start. Never throws and never blocks joining — if Resend is down or the
 * key is missing, the person still joins; they just don't get the series.
 */
import { Resend } from "resend";
import type { NeoEvent } from "./types";
import { formatMoney } from "./utils";

/** Must match the trigger name typed into the Resend automation exactly. */
export const CHALLENGE_JOINED_EVENT = "challenge.joined";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://neocoaching.online").replace(/\/$/, "");

let client: Resend | null = null;
function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  if (!client) client = new Resend(key);
  return client;
}

export async function sendChallengeJoined(args: {
  email: string | null | undefined;
  fullName: string | null | undefined;
  event: NeoEvent;
  status: "active" | "pending_payment";
  amountDue: number;
}): Promise<void> {
  try {
    const resend = getResend();
    if (!resend || !args.email) return;
    const { event, status, amountDue } = args;

    const eventUrl = `${SITE_URL}/dashboard/events/${event.slug}`;
    const nextStep =
      status === "active"
        ? "You're in! Log in to your challenge dashboard to see your progress, your streak and the leaderboard."
        : `Your spot is reserved. To confirm it, pay ${formatMoney(amountDue, event.currency)} using the payment instructions on your challenge page, then submit your payment reference there.`;

    const { error } = await resend.events.send({
      event: CHALLENGE_JOINED_EVENT,
      email: args.email,
      payload: {
        firstName: (args.fullName ?? "").trim().split(/\s+/)[0] || "there",
        eventTitle: event.title,
        eventUrl,
        startDate: event.start_date,
        status,
        nextStep,
      },
    });
    if (error) console.error("resend event error:", error);
  } catch (err) {
    console.error("sendChallengeJoined failed:", err);
  }
}
