"use client";

import { useEffect, useState } from "react";
import { Users, Dumbbell, Ticket } from "lucide-react";
import type { PublicStatsResponse } from "@/lib/events/types";
import { Podium } from "./ChallengeWidgets";

/** Public social proof: count, trained today, spots left, top 3. */
export default function EventLiveStats({ slug, showPodium }: { slug: string; showPodium: boolean }) {
  const [stats, setStats] = useState<PublicStatsResponse | null>(null);

  useEffect(() => {
    fetch(`/api/events/${slug}/public-stats`)
      .then((r) => r.json())
      .then((j) => j.success && setStats(j))
      .catch(() => {});
  }, [slug]);

  if (!stats) return null;

  const pills = [
    { icon: <Users size={15} />, value: stats.participantCount, label: "joined" },
    showPodium && { icon: <Dumbbell size={15} />, value: stats.trainedTodayCount, label: "trained today" },
    stats.spotsLeft !== null && { icon: <Ticket size={15} />, value: stats.spotsLeft, label: "spots left" },
  ].filter(Boolean) as { icon: React.ReactNode; value: number; label: string }[];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-3">
        {pills.map((p) => (
          <div key={p.label} className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.04] border border-white/8">
            <span className="text-[#D4AF37]">{p.icon}</span>
            <span className="font-black text-white">{p.value}</span>
            <span className="text-white/45 text-sm">{p.label}</span>
          </div>
        ))}
      </div>

      {showPodium && (
        <div className="bg-[#0a0a0a] border border-white/6 rounded-3xl p-6">
          <p className="section-label mb-1">Leaderboard</p>
          <h3 className="text-xl font-black mb-6">Who&apos;s Killing It 🔥</h3>
          <Podium entries={stats.top3} />
        </div>
      )}
    </div>
  );
}
