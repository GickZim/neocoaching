"use client";

import { useEffect, useState } from "react";
import { CheckCircle, Loader2, Tag } from "lucide-react";
import { formatMoney } from "@/lib/events/utils";
import type { NeoEvent } from "@/lib/events/types";

export type AppliedCode = { code: string; percent: number; price: number; codeNotNeeded: boolean };

/** "Have a code?" box. Checks the code on the server and reports the new price. */
export default function ReferralCodeField({
  event,
  code,
  applied,
  onCode,
  onApplied,
}: {
  event: NeoEvent;
  code: string;
  applied: AppliedCode | null;
  onCode: (v: string) => void;
  onApplied: (a: AppliedCode | null) => void;
}) {
  const [checking, setChecking] = useState(false);
  const [msg, setMsg] = useState("");

  // A code that arrives pre-filled from a shared link (?ref=CODE) is checked automatically.
  useEffect(() => {
    if (!code.trim()) return;
    fetch(`/api/events/${event.slug}/validate-code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code.trim() }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          onApplied({ code: json.code, percent: json.percent, price: json.price, codeNotNeeded: json.codeNotNeeded });
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function apply() {
    const trimmed = code.trim();
    if (!trimmed) return;
    setChecking(true);
    setMsg("");
    const res = await fetch(`/api/events/${event.slug}/validate-code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: trimmed }),
    });
    const json = await res.json().catch(() => ({}));
    setChecking(false);
    if (!json.success) {
      onApplied(null);
      return setMsg(json.error || "That code isn't valid.");
    }
    onApplied({ code: json.code, percent: json.percent, price: json.price, codeNotNeeded: json.codeNotNeeded });
  }

  return (
    <div className="mt-5">
      <label className="flex items-center gap-1.5 text-xs text-white/40 mb-1.5">
        <Tag size={12} /> Referral code <span className="text-white/25">(optional)</span>
      </label>
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => {
            onCode(e.target.value.toUpperCase());
            if (applied) onApplied(null);
            setMsg("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          placeholder="e.g. TENDAI15"
          className="field-premium text-sm flex-1 uppercase"
          autoCapitalize="characters"
          autoComplete="off"
        />
        <button
          type="button"
          onClick={apply}
          disabled={checking || !code.trim()}
          className="px-4 rounded-xl border border-[#D4AF37]/40 text-[#D4AF37] text-sm font-bold disabled:opacity-40"
        >
          {checking ? <Loader2 size={14} className="animate-spin" /> : "Apply"}
        </button>
      </div>
      {applied && (
        <p className="text-xs mt-2 flex items-center gap-1.5 text-green-400">
          <CheckCircle size={13} />
          {applied.codeNotNeeded
            ? "Code accepted — your client discount is already as good or better."
            : `${applied.percent}% off applied — you pay ${formatMoney(applied.price, event.currency)}`}
        </p>
      )}
      {msg && <p className="text-xs mt-2 text-[#ff4d45]">{msg}</p>}
    </div>
  );
}
