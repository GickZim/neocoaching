"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { showToast } from "@/components/ui/toast";
import { GOAL_LABEL } from "@/lib/events/transformation";
import type { EventParticipant, TransformationGoal, TransformationInfo } from "@/lib/events/types";

/**
 * Coach view of one participant's transformation: live numbers + controls to
 * fix the goal/start weight or set verified final points (e.g. for recomp).
 */
export default function CoachTransformationRow({
  participant,
  name,
  live,
  onSaved,
}: {
  participant: EventParticipant;
  name: string;
  live: TransformationInfo | null;
  onSaved: () => void;
}) {
  const [goal, setGoal] = useState<TransformationGoal | "">(participant.goal ?? "");
  const [startWeight, setStartWeight] = useState(participant.start_weight?.toString() ?? "");
  const [override, setOverride] = useState(participant.transformation_override_points?.toString() ?? "");
  const [note, setNote] = useState(participant.transformation_note ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const res = await fetch("/api/coach/events/participants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        participantId: participant.id,
        action: "transformation",
        ...(goal ? { goal, startWeight } : {}),
        overridePoints: override === "" ? null : override,
        note,
      }),
    });
    const json = await res.json();
    setSaving(false);
    if (!json.success) return showToast(json.error || "Could not save.", "error");
    showToast("Transformation updated ✅", "success");
    onSaved();
  }

  const kg = live?.changeKg;

  return (
    <div className="p-4 rounded-2xl bg-[#0a0a0a] border border-white/6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-white">{name}</p>
        <div className="flex flex-wrap gap-2 text-[11px] font-bold">
          {live?.goal && <span className="px-2 py-1 rounded-full bg-white/5 text-white/60">{GOAL_LABEL[live.goal]}</span>}
          <span className="px-2 py-1 rounded-full bg-[#D4AF37]/10 text-[#D4AF37]">+{live?.points ?? 0} pts</span>
          {live?.progressPct !== null && live?.progressPct !== undefined && (
            <span className="px-2 py-1 rounded-full bg-white/5 text-white/60">{live.progressPct}% of goal</span>
          )}
          {live?.verified && <span className="px-2 py-1 rounded-full bg-green-500/10 text-green-400">Verified</span>}
          {live?.cappedByPace && <span className="px-2 py-1 rounded-full bg-[#E10600]/15 text-[#ff4d45]">Too fast ⚠️</span>}
          {live?.needsSetup && <span className="px-2 py-1 rounded-full bg-[#E10600]/15 text-[#ff4d45]">No goal set</span>}
        </div>
      </div>

      <p className="text-xs text-white/45">
        Start {live?.startWeight ?? "—"} kg → latest {live?.currentWeight ?? "—"} kg
        {kg !== null && kg !== undefined && ` (${kg > 0 ? "+" : ""}${kg} kg)`} · {live?.weighIns ?? 0} weigh-ins
        {live?.lastWeighIn && ` · last ${live.lastWeighIn}`}
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <select value={goal} onChange={(e) => setGoal(e.target.value as TransformationGoal)} className="field-premium text-xs">
          <option value="">Goal…</option>
          <option value="lose">Lose fat</option>
          <option value="gain">Build muscle</option>
          <option value="recomp">Recomp</option>
        </select>
        <input type="number" step="0.1" placeholder="Start kg" value={startWeight} onChange={(e) => setStartWeight(e.target.value)} className="field-premium text-xs" />
        <input type="number" min={0} placeholder="Final pts (override)" value={override} onChange={(e) => setOverride(e.target.value)} className="field-premium text-xs" title="Leave empty to use automatic scoring" />
        <button onClick={save} disabled={saving} className="btn-gold text-xs py-2 flex items-center justify-center">
          {saving ? <Loader2 size={14} className="animate-spin" /> : "Save"}
        </button>
      </div>
      <input placeholder="Private note (e.g. verified with scale photo 30 Mar)" value={note} onChange={(e) => setNote(e.target.value)} className="field-premium text-xs" />
    </div>
  );
}
