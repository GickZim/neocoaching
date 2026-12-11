"use client";

import { motion } from "framer-motion";
import { Flame } from "lucide-react";
import { BADGES, BADGE_MAP } from "@/lib/events/badges";
import type { BadgeCode, LeaderboardEntry, ParticipantStats, PartnerKind } from "@/lib/events/types";
import PartnerPill, { partnerRowClass } from "./PartnerPill";

/* ─── Progress ring: "Day 9 of 21" ─────────────────────────────────────────── */
export function ProgressRing({ day, total, label }: { day: number; total: number; label?: string }) {
  const size = 132;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = total > 0 ? Math.min(1, day / total) : 0;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.06)" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="#D4AF37"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[10px] font-bold tracking-widest uppercase text-white/35">{label ?? "Day"}</span>
        <span className="text-4xl font-black text-white leading-none">{day}</span>
        <span className="text-xs text-white/35 mt-0.5">of {total}</span>
      </div>
    </div>
  );
}

/* ─── Stat tile ─────────────────────────────────────────────────────────────── */
export function StatTile({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="bg-[#0a0a0a] border border-white/6 rounded-2xl p-4">
      <p className="text-2xl font-black text-white leading-none">{value}</p>
      <p className="text-xs text-white/40 font-medium mt-1.5">{label}</p>
      {sub && <p className="text-[11px] text-[#D4AF37] mt-1">{sub}</p>}
    </div>
  );
}

/* ─── Challenge calendar ───────────────────────────────────────────────────── */
const DAY_STYLE: Record<ParticipantStats["calendar"][number]["status"], string> = {
  done: "bg-[#D4AF37] text-black",
  active: "bg-[#D4AF37]/20 text-[#D4AF37]",
  missed: "bg-[#E10600]/10 text-[#ff4d45]/70",
  today: "border border-dashed border-[#D4AF37]/60 text-white",
  future: "bg-white/[0.03] text-white/20",
};

export function ChallengeCalendar({ calendar }: { calendar: ParticipantStats["calendar"] }) {
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {calendar.map((d, i) => (
          <div
            key={d.date}
            title={`${d.date} · ${d.points} pts`}
            className={`aspect-square rounded-lg flex items-center justify-center text-xs font-bold ${DAY_STYLE[d.status]}`}
          >
            {i + 1}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2 mt-4 text-[11px] text-white/40">
        {[
          ["bg-[#D4AF37]", "Workout done"],
          ["bg-[#D4AF37]/20", "Active (nutrition / check-in)"],
          ["bg-[#E10600]/20", "Missed"],
        ].map(([c, l]) => (
          <span key={l} className="flex items-center gap-1.5">
            <span className={`w-3 h-3 rounded ${c}`} /> {l}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ─── Badge grid (earned in gold, locked greyed with hint) ─────────────────── */
export function BadgeGrid({ earned }: { earned: BadgeCode[] }) {
  const set = new Set(earned);
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
      {BADGES.map((b) => {
        const has = set.has(b.code);
        return (
          <div
            key={b.code}
            title={b.description}
            className={`rounded-2xl p-3 text-center border transition ${
              has ? "border-[#D4AF37]/30 bg-[#D4AF37]/[0.07]" : "border-white/5 bg-white/[0.02] opacity-40 grayscale"
            }`}
          >
            <div className="text-2xl">{b.emoji}</div>
            <p className={`text-[11px] font-bold mt-1 ${has ? "text-[#D4AF37]" : "text-white/50"}`}>{b.name}</p>
            <p className="text-[10px] text-white/35 mt-0.5 leading-snug">{b.description}</p>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Avatar ───────────────────────────────────────────────────────────────── */
function Avatar({ initials, size = 40, ring }: { initials: string; size?: number; ring?: string }) {
  return (
    <div
      className="rounded-full gold-gradient-bg flex items-center justify-center font-black text-black shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.34, boxShadow: ring ? `0 0 0 3px ${ring}` : undefined }}
    >
      {initials}
    </div>
  );
}

/* ─── Podium (top 3) ───────────────────────────────────────────────────────── */
export function Podium({
  entries,
}: {
  entries: { name: string; initials: string; points: number; partnerKind?: PartnerKind | null }[];
}) {
  if (!entries.length) {
    return <p className="text-white/35 text-sm text-center py-6">No points on the board yet — be the first! 🔥</p>;
  }
  const order = [entries[1], entries[0], entries[2]];
  const meta = [
    { h: "h-20", medal: "🥈", ring: "#c0c0c0" },
    { h: "h-28", medal: "🥇", ring: "#D4AF37" },
    { h: "h-14", medal: "🥉", ring: "#cd7f32" },
  ];
  return (
    <div className="flex items-end justify-center gap-3 sm:gap-5">
      {order.map((e, i) =>
        e ? (
          <motion.div
            key={`${e.name}-${i}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 * i }}
            className="flex flex-col items-center w-24 sm:w-28"
          >
            <span className="text-2xl mb-1">{meta[i].medal}</span>
            <Avatar initials={e.initials} size={i === 1 ? 56 : 46} ring={meta[i].ring} />
            <p className="text-xs font-bold text-white mt-2 truncate max-w-full">{e.name}</p>
            {e.partnerKind && <div className="mt-1"><PartnerPill kind={e.partnerKind} /></div>}
            <p className="text-[11px] text-[#D4AF37] font-bold">{e.points} pts</p>
            <div className={`w-full ${meta[i].h} mt-2 rounded-t-xl bg-gradient-to-b from-[#D4AF37]/25 to-transparent border-t border-[#D4AF37]/30`} />
          </motion.div>
        ) : (
          <div key={`empty-${i}`} className="w-24 sm:w-28" />
        ),
      )}
    </div>
  );
}

/* ─── "Trained today" strip ────────────────────────────────────────────────── */
export function TrainedTodayStrip({ entries }: { entries: LeaderboardEntry[] }) {
  const trained = entries.filter((e) => e.trainedToday);
  if (!trained.length) {
    return <p className="text-white/35 text-sm">Nobody has logged a workout yet today. Set the pace 💪</p>;
  }
  return (
    <div className="flex items-center gap-3">
      <div className="flex -space-x-2">
        {trained.slice(0, 8).map((e) => (
          <div key={e.userId} title={e.name} className="rounded-full border-2 border-black">
            <Avatar initials={e.initials} size={34} />
          </div>
        ))}
      </div>
      <p className="text-sm text-white/60">
        <span className="font-bold text-white">{trained.length}</span> trained today
      </p>
    </div>
  );
}

/* ─── Full leaderboard ─────────────────────────────────────────────────────── */
export function LeaderboardTable({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <div className="space-y-1.5">
      {entries.map((e) => (
        <div
          key={e.userId}
          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border ${
            e.isMe ? "bg-[#D4AF37]/10 border-[#D4AF37]/30" : "bg-white/[0.02] border-white/5"
          } ${partnerRowClass(e.partnerKind)}`}
        >
          <span className={`w-7 text-center font-black ${e.rank <= 3 ? "text-[#D4AF37]" : "text-white/40"}`}>
            {e.rank}
          </span>
          <Avatar initials={e.initials} size={32} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">
              {e.name} {e.isMe && <span className="text-[#D4AF37] text-xs">(you)</span>}{" "}
              <PartnerPill kind={e.partnerKind} />
            </p>
            <p className="text-[11px] text-white/35 flex items-center gap-2">
              {e.workouts} workouts
              {e.currentStreak > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[#ff7a45]">
                  <Flame size={10} /> {e.currentStreak}
                </span>
              )}
              <span className="truncate">{e.badges.map((b) => BADGE_MAP[b]?.emoji).join(" ")}</span>
            </p>
          </div>
          {e.trainedToday && <span className="w-2 h-2 rounded-full bg-green-400 shrink-0" title="Trained today" />}
          <div className="text-right shrink-0">
            <p className="text-sm font-black text-white tabular-nums">{e.points}</p>
            {e.transformation && e.transformation.points > 0 && (
              <p
                className="text-[10px] text-[#D4AF37] font-semibold whitespace-nowrap"
                title={`${e.consistencyPoints} consistency + ${e.transformation.points} transformation`}
              >
                +{e.transformation.points} progress
                {e.transformation.progressPct !== null && ` · ${e.transformation.progressPct}%`}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
