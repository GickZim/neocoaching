"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, Dumbbell, EyeOff, Eye, Loader2 } from "lucide-react";
import { showToast } from "@/components/ui/toast";
import {
  BadgeGrid,
  ChallengeCalendar,
  LeaderboardTable,
  Podium,
  ProgressRing,
  StatTile,
  TrainedTodayStrip,
} from "@/components/events/ChallengeWidgets";
import { MyTransformationCard, ProgressUpdates } from "@/components/events/TransformationWidgets";
import { BADGES } from "@/lib/events/badges";
import type { DisplayMode, LeaderboardResponse } from "@/lib/events/types";

function Card({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="bg-[#0a0a0a] border border-white/6 rounded-2xl p-5 sm:p-6">
      <div className="flex items-center justify-between mb-5">
        <h2 className="font-bold text-white">{title}</h2>
        {right}
      </div>
      {children}
    </div>
  );
}

export default function MyChallengePage() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState("");
  const [savingPrivacy, setSavingPrivacy] = useState(false);

  const fetchBoard = useCallback(
    () => fetch(`/api/events/${slug}/leaderboard`, { cache: "no-store" }).then((r) => r.json()),
    [slug],
  );

  const apply = useCallback((json: LeaderboardResponse | { success: false; error?: string }) => {
    if (!json.success) setError(json.error || "Could not load this challenge.");
    else setData(json);
  }, []);

  const load = () => fetchBoard().then(apply);

  useEffect(() => {
    fetchBoard().then(apply);
  }, [fetchBoard, apply]);

  async function togglePrivacy() {
    if (!data?.me) return;
    const next: DisplayMode = data.me.displayMode === "full" ? "initials" : "full";
    setSavingPrivacy(true);
    const res = await fetch(`/api/events/${slug}/preferences`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayMode: next }),
    });
    setSavingPrivacy(false);
    if (!res.ok) return showToast("Could not update privacy.", "error");
    showToast(next === "initials" ? "Others now see your initials only." : "Others now see your name.", "success");
    load();
  }

  if (error) {
    return (
      <div className="max-w-md mx-auto text-center py-24">
        <p className="text-white/60 mb-6">{error}</p>
        <Link href={`/events/${slug}`} className="btn-gold text-sm">View event</Link>
      </div>
    );
  }

  if (!data) {
    return <div className="flex justify-center py-32"><Loader2 className="animate-spin text-[#D4AF37]" size={28} /></div>;
  }

  const { event, phase, me, leaderboard } = data;
  const above = me ? leaderboard.find((e) => e.rank === me.rank - 1) : undefined;
  const gap = above && me ? above.points - me.points : 0;
  const today = new Date().toISOString().split("T")[0];
  const loggedToday = me?.calendar.find((d) => d.date === today);

  return (
    <div className="pb-12 space-y-6 max-w-5xl">
      <Link href="/dashboard/events" className="inline-flex items-center gap-1.5 text-white/40 hover:text-white text-sm transition">
        <ArrowLeft size={14} /> My events
      </Link>

      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl border border-[#D4AF37]/20 bg-gradient-to-br from-[#1a1200] via-[#0a0a0a] to-black p-6 sm:p-8 flex flex-col sm:flex-row gap-6 sm:items-center"
      >
        <ProgressRing day={data.dayNumber} total={data.totalDays} label={phase === "ended" ? "Final" : "Day"} />
        <div className="flex-1 min-w-0">
          <p className="section-label mb-2">
            {phase === "upcoming" ? "Starting soon" : phase === "live" ? "● Live challenge" : "Challenge complete"}
          </p>
          <h1 className="text-2xl sm:text-3xl font-black">{event.title}</h1>
          {me && phase !== "upcoming" && (
            <p className="text-white/55 mt-2">
              You&apos;re <span className="text-[#D4AF37] font-black">#{me.rank}</span> of {data.participantCount}
              {gap > 0 && <> · <span className="text-white">{gap} pts</span> behind #{me.rank - 1}</>}
              {me.rank === 1 && " · You're leading! 👑"}
            </p>
          )}
          {phase === "upcoming" && <p className="text-white/55 mt-2">Your stats go live on day 1. Rest up and prep your meals 🥗</p>}
        </div>
        {phase === "live" && (
          <Link
            href="/dashboard/tracker"
            className={`text-sm px-5 py-3 rounded-full font-bold flex items-center gap-2 justify-center ${
              loggedToday?.status === "done" ? "bg-green-500/15 text-green-400 border border-green-500/25" : "btn-gold"
            }`}
          >
            <Dumbbell size={15} />
            {loggedToday?.status === "done" ? "Today logged ✓" : "Log today"}
          </Link>
        )}
      </motion.div>

      {me && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatTile
            label="Total points"
            value={me.points}
            sub={me.transformation ? `${me.consistencyPoints} consistency + ${me.transformation.points} progress` : undefined}
          />
          <StatTile label="Workouts" value={me.workouts} sub={`${me.adherence}% adherence`} />
          <StatTile label="Current streak" value={`🔥 ${me.currentStreak}`} sub={`Best: ${me.bestStreak}`} />
          <StatTile label="Check-ins" value={me.checkins} sub={`${me.mealDays} on-plan meal days`} />
        </div>
      )}

      {event.transformation_enabled && (
        <div className="grid lg:grid-cols-2 gap-6">
          {me?.transformation && (
            <Card title="My Transformation 📈">
              <MyTransformationCard
                slug={event.slug}
                t={me.transformation}
                maxPoints={event.transformation_max_points}
                onSaved={load}
              />
            </Card>
          )}
          <Card title="Progress Updates">
            <ProgressUpdates entries={leaderboard} />
          </Card>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <Card title="Who's Killing It 🏆">
          <Podium entries={leaderboard.filter((e) => e.points > 0).slice(0, 3)} />
          <div className="divider-gold my-6" />
          <TrainedTodayStrip entries={leaderboard} />
        </Card>

        {me && (
          <Card title="Your Challenge Calendar">
            <ChallengeCalendar calendar={me.calendar} />
          </Card>
        )}
      </div>

      {me && (
        <Card title={`Badges · ${me.badges.length}/${BADGES.length}`}>
          <BadgeGrid earned={me.badges} />
        </Card>
      )}

      <Card
        title="Leaderboard"
        right={
          me && (
            <button
              onClick={togglePrivacy}
              disabled={savingPrivacy}
              className="text-xs text-white/45 hover:text-white flex items-center gap-1.5"
            >
              {me.displayMode === "full" ? <Eye size={13} /> : <EyeOff size={13} />}
              {me.displayMode === "full" ? "Showing your name" : "Showing initials only"}
            </button>
          )
        }
      >
        <LeaderboardTable entries={leaderboard} />
      </Card>

      {/* The conversion moment: non-clients who showed up get the coaching offer. */}
      {data.viewerRole === "participant" && phase !== "upcoming" && (
        <div className="rounded-3xl border border-[#D4AF37]/30 bg-gradient-to-br from-[#1a1200] to-black p-6 sm:p-8 text-center">
          <p className="section-label mb-2">{phase === "ended" ? "What's next?" : "Want faster results?"}</p>
          <h2 className="text-2xl font-black">Keep the momentum with 1:1 coaching</h2>
          <p className="text-white/50 text-sm mt-2 max-w-lg mx-auto">
            Custom workout plan, custom meal plan and weekly check-ins with Coach Neo, built on the habits you&apos;ve
            already started.
          </p>
          <Link href="/apply" className="btn-gold inline-block mt-6 text-sm">Apply for Coaching →</Link>
        </div>
      )}

      <p className="text-xs text-white/30 text-center">
        Points come from your Daily Tracker, completed workouts and weekly check-ins
        {event.transformation_enabled && ", plus progress toward your goal from the weight in each check-in"}. Your kg
        are never shown to other members.
      </p>
    </div>
  );
}
