import { getAuthUser, getProfile, getSupabaseAdmin, jsonError } from "@/lib/supabase-server";
import { buildLeaderboard, getEventBySlug } from "@/lib/events/leaderboard";
import { displayName, eventDayNumber, eventPhase, eventTotalDays, initialsOf } from "@/lib/events/utils";
import { publicTransformation } from "@/lib/events/transformation";
import type { LeaderboardResponse } from "@/lib/events/types";

// Full challenge dashboard — only for ACTIVE participants (and the coach).
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await getAuthUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { slug } = await params;
    const admin = getSupabaseAdmin();
    const event = await getEventBySlug(admin, slug);
    if (!event) return jsonError("Event not found", 404);

    const profile = await getProfile(user.id);
    const isCoach = profile?.role === "coach";

    if (!isCoach) {
      const { data: me } = await admin
        .from("event_participants")
        .select("status")
        .eq("event_id", event.id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (me?.status !== "active") return jsonError("Join this event to see the leaderboard", 403);
    }

    const ranked = await buildLeaderboard(admin, event);
    const mine = ranked.find((r) => r.userId === user.id);

    const body: LeaderboardResponse = {
      success: true,
      event,
      phase: eventPhase(event),
      dayNumber: eventDayNumber(event),
      totalDays: eventTotalDays(event),
      me: mine
        ? {
            points: mine.points,
            workouts: mine.workouts,
            mealDays: mine.mealDays,
            checkins: mine.checkins,
            hydrationDays: mine.hydrationDays,
            currentStreak: mine.currentStreak,
            bestStreak: mine.bestStreak,
            daysElapsed: mine.daysElapsed,
            totalDays: mine.totalDays,
            adherence: mine.adherence,
            trainedToday: mine.trainedToday,
            badges: mine.badges,
            calendar: mine.calendar,
            rank: mine.rank,
            displayMode: mine.displayMode,
            consistencyPoints: mine.consistencyPoints,
            transformation: mine.transformation, // includes own kg — it's theirs

          }
        : null,
      leaderboard: ranked.map((r) => ({
        userId: r.userId,
        // The coach always sees real names; participants see what each person allowed.
        name: isCoach ? r.fullName || "Athlete" : displayName(r.fullName, r.displayMode),
        initials: !isCoach && r.displayMode === "initials" ? "•" : initialsOf(r.fullName),
        rank: r.rank,
        points: r.points,
        consistencyPoints: r.consistencyPoints,
        // Others see points + % of goal, never someone else's kg (coach sees all).
        transformation:
          r.transformation && !isCoach && r.userId !== user.id
            ? publicTransformation(r.transformation)
            : r.transformation,
        workouts: r.workouts,
        currentStreak: r.currentStreak,
        trainedToday: r.trainedToday,
        badges: r.badges,
        partnerKind: r.partnerKind,
        isMe: r.userId === user.id,
      })),
      participantCount: ranked.length,
      trainedTodayCount: ranked.filter((r) => r.trainedToday).length,
      viewerRole: profile?.role ?? null,
    };

    return Response.json(body);
  } catch (err) {
    console.error("leaderboard error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
