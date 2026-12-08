"use client";

import { useState } from "react";
import Link from "next/link";
import { ClipboardCheck, Lock, TrendingDown, TrendingUp } from "lucide-react";
import { showToast } from "@/components/ui/toast";
import { GOAL_LABEL } from "@/lib/events/transformation";
import type { LeaderboardEntry, TransformationGoal, TransformationInfo } from "@/lib/events/types";
import GoalFields from "./GoalFields";

/* ─── My transformation card ───────────────────────────────────────────────── */
export function MyTransformationCard({
  slug,
  t,
  maxPoints,
  onSaved,
}: {
  slug: string;
  t: TransformationInfo;
  maxPoints: number;
  onSaved: () => void;
}) {
  const [goal, setGoal] = useState<TransformationGoal | "">("");
  const [weight, setWeight] = useState("");
  const [saving, setSaving] = useState(false);

  async function saveGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!goal) return showToast("Please choose your goal.", "error");
    setSaving(true);
    const res = await fetch(`/api/events/${slug}/preferences`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goal, startWeight: weight }),
    });
    const json = await res.json();
    setSaving(false);
    if (!json.success) return showToast(json.error || "Could not save.", "error");
    showToast("Goal saved 🎯 Your progress points start with your next check-in.", "success");
    onSaved();
  }

  if (t.needsSetup) {
    return (
      <form onSubmit={saveGoal} className="space-y-4">
        <p className="text-sm text-white/55">
          Set your goal and starting weight to start earning up to <span className="text-[#D4AF37] font-bold">{maxPoints} transformation points</span>.
        </p>
        <GoalFields goal={goal} weight={weight} onGoal={setGoal} onWeight={setWeight} />
        <button disabled={saving} className="btn-gold w-full text-sm">{saving ? "Saving…" : "Save My Goal"}</button>
      </form>
    );
  }

  const pct = t.progressPct ?? 0;
  const losing = t.goal === "lose";
  const Trend = losing ? TrendingDown : TrendingUp;

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-4xl font-black text-white leading-none">+{t.points}</p>
          <p className="text-xs text-white/40 mt-1.5">transformation pts · max {maxPoints}</p>
        </div>
        {t.goal && (
          <span className="text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full bg-[#D4AF37]/10 text-[#D4AF37]">
            {GOAL_LABEL[t.goal]}
          </span>
        )}
      </div>

      {t.verified ? (
        <p className="text-sm text-green-400">✓ Verified by Coach Neo</p>
      ) : t.goal === "recomp" ? (
        <p className="text-sm text-white/50">
          Recomp changes show in the mirror more than on the scale. Coach Neo scores your transformation from your
          check-ins and photos.
        </p>
      ) : (
        <>
          <div>
            <div className="flex justify-between text-xs text-white/45 mb-1.5">
              <span>Healthy goal progress</span>
              <span className="text-white font-bold">{pct}%</span>
            </div>
            <div className="progress-bar-track">
              <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-black/40 rounded-xl p-3">
              <p className="text-lg font-black">{t.startWeight ?? "—"}</p>
              <p className="text-[10px] text-white/40">Start kg</p>
            </div>
            <div className="bg-black/40 rounded-xl p-3">
              <p className="text-lg font-black">{t.currentWeight ?? "—"}</p>
              <p className="text-[10px] text-white/40">Latest kg</p>
            </div>
            <div className="bg-black/40 rounded-xl p-3">
              <p className="text-lg font-black flex items-center justify-center gap-1">
                <Trend size={14} className="text-[#D4AF37]" />
                {t.changeKg === null || t.changeKg === undefined ? "—" : `${t.changeKg > 0 ? "+" : ""}${t.changeKg}`}
              </p>
              <p className="text-[10px] text-white/40">Change</p>
            </div>
          </div>

          {t.lastDelta > 0 && (
            <p className="text-sm text-[#D4AF37] font-semibold">🔥 +{t.lastDelta} pts from your last check-in</p>
          )}
          {t.cappedByPace && (
            <p className="text-xs text-[#ff7a45] leading-relaxed">
              You&apos;re ahead of a healthy pace. Extra change won&apos;t earn more points right now, and slow and
              steady keeps the results. Talk to Coach Neo if you&apos;re feeling drained.
            </p>
          )}
        </>
      )}

      <div className="flex items-center justify-between gap-3 pt-1">
        <p className="text-[11px] text-white/35 flex items-center gap-1.5">
          <Lock size={11} /> Only you and Coach Neo see your kg
        </p>
        <Link href="/dashboard/checkins" className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5 shrink-0">
          <ClipboardCheck size={13} /> Log check-in
        </Link>
      </div>
    </div>
  );
}

/* ─── Progress updates feed ────────────────────────────────────────────────── */
export function ProgressUpdates({ entries }: { entries: LeaderboardEntry[] }) {
  const updates = entries
    .filter((e) => e.transformation && e.transformation.lastDelta > 0 && e.transformation.lastWeighIn)
    .sort((a, b) => b.transformation!.lastWeighIn!.localeCompare(a.transformation!.lastWeighIn!))
    .slice(0, 6);

  if (!updates.length) {
    return <p className="text-white/35 text-sm">No progress updates yet. Log your weekly check-in to get on the board 📈</p>;
  }

  return (
    <div className="space-y-2">
      {updates.map((e) => (
        <div key={e.userId} className="flex items-center justify-between gap-3 text-sm">
          <p className="text-white/70 truncate">
            <span className="font-semibold text-white">{e.isMe ? "You" : e.name}</span> checked in
            {e.transformation!.goal && (
              <span className="text-white/35"> · {GOAL_LABEL[e.transformation!.goal]}</span>
            )}
          </p>
          <span className="text-[#D4AF37] font-black shrink-0">+{e.transformation!.lastDelta} pts</span>
        </div>
      ))}
    </div>
  );
}
