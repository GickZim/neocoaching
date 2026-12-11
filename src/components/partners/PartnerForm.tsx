"use client";

import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import type { PartnerKind } from "@/lib/events/types";
import { callPartnersApi, type EventOption } from "./partner-types";

const DEFAULTS: Record<PartnerKind, number> = { ambassador: 15, creator: 10 };

export default function PartnerForm({ events, onCreated }: { events: EventOption[]; onCreated: (info: { name: string; code: string; warning?: string | null }) => void }) {
  const [kind, setKind] = useState<PartnerKind>("ambassador");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [percent, setPercent] = useState("");
  const [code, setCode] = useState("");
  const [eventId, setEventId] = useState("");
  const [email, setEmail] = useState("");
  const [freeEntry, setFreeEntry] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function pickKind(k: PartnerKind) {
    setKind(k);
    setFreeEntry(k === "ambassador");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await callPartnersApi("/api/coach/partners", "POST", {
      name, kind, contact,
      discountPercent: percent || undefined,
      code: code || undefined,
      eventId: eventId || undefined,
      accountEmail: email || undefined,
      freeEntry,
    });
    setBusy(false);
    if (!res.success) return setError(res.error || "Could not create.");
    const keepEmail = email;
    setName(""); setContact(""); setPercent(""); setCode(""); setEventId(""); setEmail(res.warning ? keepEmail : "");
    onCreated({ name: res.partner?.name ?? name, code: res.partner?.code ?? "", warning: res.warning });
  }

  return (
    <form onSubmit={submit} className="rounded-2xl bg-[#0a0a0a] border border-[#D4AF37]/20 p-5 space-y-4">
      <p className="font-black">Add an ambassador or creator</p>
      <div className="flex gap-1 p-1 bg-white/[0.03] rounded-xl w-fit">
        {(["ambassador", "creator"] as PartnerKind[]).map((k) => (
          <button key={k} type="button" onClick={() => pickKind(k)}
            className={`px-4 py-2 rounded-lg text-xs font-bold capitalize ${kind === k ? "bg-[#D4AF37] text-black" : "text-white/50"}`}>
            {k} · {DEFAULTS[k]}%
          </button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="field-premium text-sm" />
        <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="WhatsApp / Instagram handle" className="field-premium text-sm" />
        <input value={percent} onChange={(e) => setPercent(e.target.value)} inputMode="numeric" placeholder={`Discount % (default ${DEFAULTS[kind]})`} className="field-premium text-sm" />
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Code (leave empty to auto-generate)" className="field-premium text-sm uppercase" />
        <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="field-premium text-sm">
          <option value="">Works for ALL events (incl. future)</option>
          {events.map((ev) => <option key={ev.id} value={ev.id}>Only: {ev.title}</option>)}
        </select>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Their account email (optional)" className="field-premium text-sm" />
      </div>
      <label className="flex items-center gap-2 text-sm text-white/60">
        <input type="checkbox" checked={freeEntry} onChange={(e) => setFreeEntry(e.target.checked)} className="accent-[#D4AF37]" />
        Joins challenges for free (needs their account email above)
      </label>
      {error && <p className="text-[#ff4d45] text-sm">{error}</p>}
      <button disabled={busy} className="btn-gold text-sm px-6 py-2.5 flex items-center gap-2">
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Create &amp; generate code
      </button>
    </form>
  );
}
