import { getSupabaseAdmin, jsonError } from "@/lib/supabase-server";
import { buildLeaderboard, countSeatsTaken, getEventBySlug } from "@/lib/events/leaderboard";
import { displayName, initialsOf } from "@/lib/events/utils";
import type { PublicStatsResponse } from "@/lib/events/types";

// Public social proof for the event page: participant count + top 3 only.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const admin = getSupabaseAdmin();
    const event = await getEventBySlug(admin, slug);
    if (!event || event.status !== "published") return jsonError("Event not found", 404);

    const [ranked, seatsTaken] = await Promise.all([
      buildLeaderboard(admin, event),
      countSeatsTaken(admin, event.id),
    ]);

    const body: PublicStatsResponse = {
      success: true,
      participantCount: ranked.length,
      trainedTodayCount: ranked.filter((r) => r.trainedToday).length,
      spotsLeft: event.capacity ? Math.max(0, event.capacity - seatsTaken) : null,
      top3: ranked
        .filter((r) => r.points > 0)
        .slice(0, 3)
        .map((r) => ({
          name: displayName(r.fullName, r.displayMode),
          initials: r.displayMode === "initials" ? "•" : initialsOf(r.fullName),
          points: r.points,
          partnerKind: r.partnerKind,
        })),
    };

    return Response.json(body, {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch (err) {
    console.error("public-stats error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
