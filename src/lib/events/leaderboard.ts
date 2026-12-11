/**
 * Server-only: loads every active participant's activity for an event and
 * turns it into stats + ranks. Uses the service-role client because
 * participants need to see each other's AGGREGATES (never raw data).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { computeStats, emptyDay, rankEntries, type DayActivity } from "./scoring";
import { computeTransformation, type WeighIn } from "./transformation";
import type {
  BadgeCode,
  DisplayMode,
  NeoEvent,
  ParticipantStats,
  PartnerKind,
  TransformationGoal,
  TransformationInfo,
} from "./types";
import { todayStr } from "./utils";

/** `points` = total (consistency + transformation). Transformation info here
 *  still contains private kg values — strip with publicTransformation() before
 *  sending another person's entry to a participant. */
export type RankedParticipant = ParticipantStats & {
  consistencyPoints: number;
  transformation: TransformationInfo | null;
  userId: string;
  fullName: string | null;
  displayMode: DisplayMode;
  joinedAt: string;
  partnerKind: PartnerKind | null;
  rank: number;
};

export async function getEventBySlug(admin: SupabaseClient, slug: string) {
  const { data } = await admin.from("events").select("*").eq("slug", slug).maybeSingle();
  return (data as NeoEvent | null) ?? null;
}

export async function buildLeaderboard(
  admin: SupabaseClient,
  event: NeoEvent,
): Promise<RankedParticipant[]> {
  const today = todayStr();

  const { data: participants, error } = await admin
    .from("event_participants")
    .select(
      "user_id, display_mode, joined_at, goal, start_weight, transformation_override_points, profiles(full_name)",
    )
    .eq("event_id", event.id)
    .eq("status", "active");

  if (error) throw error;
  if (!participants?.length) return [];

  const ids = participants.map((p) => p.user_id as string);

  // Ambassadors / creators (linked account + active) get a pin on the board.
  const { data: partnerRows } = await admin
    .from("event_partners")
    .select("user_id, kind, event_id")
    .in("user_id", ids)
    .eq("active", true);
  const partnerKinds = new Map<string, PartnerKind>();
  for (const r of partnerRows ?? []) {
    if (r.event_id && r.event_id !== event.id) continue;
    // an ambassador pin wins if someone is both
    if (!partnerKinds.has(r.user_id) || r.kind === "ambassador") partnerKinds.set(r.user_id, r.kind as PartnerKind);
  }
  const to = today < event.end_date ? today : event.end_date;

  // Nothing to count before the start date.
  const activity = new Map<string, Map<string, DayActivity>>();
  const weighIns = new Map<string, WeighIn[]>();
  ids.forEach((id) => {
    activity.set(id, new Map());
    weighIns.set(id, []);
  });

  if (today >= event.start_date) {
    const [tracking, sessions, checkins] = await Promise.all([
      admin
        .from("daily_tracking")
        .select("user_id, tracking_date, workout_completed, meal_plan_followed, water_intake")
        .in("user_id", ids)
        .gte("tracking_date", event.start_date)
        .lte("tracking_date", to),
      admin
        .from("workout_sessions")
        .select("user_id, logged_date")
        .in("user_id", ids)
        .eq("completed", true)
        .gte("logged_date", event.start_date)
        .lte("logged_date", to),
      admin
        .from("checkins")
        .select("user_id, created_at, weight")
        .in("user_id", ids)
        .gte("created_at", `${event.start_date}T00:00:00Z`)
        .lte("created_at", `${to}T23:59:59Z`),
    ]);

    if (tracking.error) throw tracking.error;
    if (sessions.error) throw sessions.error;
    if (checkins.error) throw checkins.error;

    const day = (userId: string, date: string) => {
      const m = activity.get(userId)!;
      if (!m.has(date)) m.set(date, emptyDay());
      return m.get(date)!;
    };

    for (const r of tracking.data ?? []) {
      const d = day(r.user_id, r.tracking_date);
      d.workout = d.workout || Boolean(r.workout_completed);
      d.meal = d.meal || Boolean(r.meal_plan_followed);
      d.water = Math.max(d.water, Number(r.water_intake) || 0);
    }
    for (const r of sessions.data ?? []) {
      day(r.user_id, r.logged_date).workout = true;
    }
    for (const r of checkins.data ?? []) {
      const date = String(r.created_at).slice(0, 10);
      day(r.user_id, date).checkin = true;
      const weight = Number(r.weight);
      if (weight > 0) weighIns.get(r.user_id)!.push({ date, weight });
    }
  }

  const ended = today > event.end_date;

  const ranked = rankEntries(
    participants.map((p) => {
      const profile = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
      const stats = computeStats(activity.get(p.user_id)!, event.start_date, event.end_date, today);
      const transformation = event.transformation_enabled
        ? computeTransformation({
            goal: (p.goal as TransformationGoal | null) ?? null,
            startWeight: p.start_weight === null ? null : Number(p.start_weight),
            weighIns: weighIns.get(p.user_id)!,
            startDate: event.start_date,
            endDate: event.end_date,
            maxPoints: event.transformation_max_points,
            overridePoints: (p.transformation_override_points as number | null) ?? null,
          })
        : null;

      const badges = [...stats.badges];
      if (transformation?.progressPct !== null && transformation?.progressPct !== undefined) {
        if (transformation.progressPct >= 50) badges.push("progress_maker");
        if (transformation.progressPct >= 100) badges.push("goal_crusher");
      }

      return {
        ...stats,
        badges,
        consistencyPoints: stats.points,
        points: stats.points + (transformation?.points ?? 0),
        transformation,
        userId: p.user_id as string,
        fullName: (profile as { full_name: string | null } | null)?.full_name ?? null,
        displayMode: p.display_mode as DisplayMode,
        joinedAt: p.joined_at as string,
        partnerKind: partnerKinds.get(p.user_id as string) ?? null,
      };
    }),
  );

  // Final awards only once the event is over (and only if they scored).
  if (ended) {
    const podium: BadgeCode[] = ["podium_gold", "podium_silver", "podium_bronze"];
    ranked.forEach((r) => {
      if (r.rank <= 3 && r.points > 0) r.badges = [...r.badges, podium[r.rank - 1]];
    });

    const topBy = (score: (r: RankedParticipant) => number) =>
      ranked.reduce<RankedParticipant | null>(
        (best, r) => (score(r) > 0 && (!best || score(r) > score(best)) ? r : best),
        null,
      );
    topBy((r) => r.consistencyPoints)?.badges.push("consistency_king");
    if (event.transformation_enabled) {
      topBy((r) => r.transformation?.points ?? 0)?.badges.push("best_transformation");
    }
  }

  return ranked;
}

export async function countSeatsTaken(admin: SupabaseClient, eventId: string) {
  const { count } = await admin
    .from("event_participants")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .in("status", ["active", "pending_payment", "payment_submitted"]);
  return count ?? 0;
}
