"use client";

import type { TransformationGoal } from "@/lib/events/types";

const GOALS: { value: TransformationGoal; emoji: string; label: string }[] = [
  { value: "lose", emoji: "🔥", label: "Lose fat" },
  { value: "gain", emoji: "💪", label: "Build muscle" },
  { value: "recomp", emoji: "⚖️", label: "Recomp" },
];

/** Goal picker + current weight. Used when joining and in "set your goal". */
export default function GoalFields({
  goal,
  weight,
  onGoal,
  onWeight,
}: {
  goal: TransformationGoal | "";
  weight: string;
  onGoal: (g: TransformationGoal) => void;
  onWeight: (w: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs text-white/45 mb-2">Your goal for this challenge</p>
        <div className="grid grid-cols-3 gap-2">
          {GOALS.map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => onGoal(g.value)}
              aria-pressed={goal === g.value}
              className={`rounded-xl py-2.5 text-xs font-bold border transition ${
                goal === g.value
                  ? "bg-[#D4AF37] text-black border-[#D4AF37]"
                  : "border-white/10 text-white/60 hover:border-[#D4AF37]/40"
              }`}
            >
              <span className="block text-base">{g.emoji}</span>
              {g.label}
            </button>
          ))}
        </div>
      </div>
      <input
        required
        type="number"
        inputMode="decimal"
        step="0.1"
        min={25}
        max={350}
        placeholder="Current weight (kg)"
        value={weight}
        onChange={(e) => onWeight(e.target.value)}
        className="field-premium text-sm"
      />
      <p className="text-[11px] text-white/35 leading-relaxed">
        Your weight stays private between you and Coach Neo. Others only see the points you earn from progress.
      </p>
    </div>
  );
}
