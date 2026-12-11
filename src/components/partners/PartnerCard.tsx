"use client";

import { useState } from "react";
import { Check, Copy, Plus, Trash2 } from "lucide-react";
import type { PartnerDeliverable } from "@/lib/events/types";
import { formatMoney } from "@/lib/events/utils";
import { callPartnersApi, type EventOption, type PartnerRow } from "./partner-types";

export default function PartnerCard({
  partner,
  events,
  onChanged,
}: {
  partner: PartnerRow;
  events: EventOption[];
  onChanged: () => void;
}) {
  const [msg, setMsg] = useState("");
  const [linkMsg, setLinkMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [linking, setLinking] = useState(false);
  const [percent, setPercent] = useState(String(partner.discount_percent));
  const [email, setEmail] = useState("");
  const [newItem, setNewItem] = useState("");
  const [linkEvent, setLinkEvent] = useState(partner.event_id ?? "");
  const [copied, setCopied] = useState("");

  const scoped = events.find((e) => e.id === partner.event_id);
  const shareEvents = scoped ? [scoped] : events.filter((e) => e.status === "published");
  const doneCount = partner.deliverables.filter((d) => d.done).length;

  async function save(patch: Record<string, unknown>) {
    setMsg("");
    const res = await callPartnersApi(`/api/coach/partners/${partner.id}`, "PATCH", patch);
    if (!res.success) return setMsg(res.error || "Could not save.");
    onChanged();
  }

  async function linkAccount(emailToLink: string) {
    setLinking(true);
    setLinkMsg(null);
    const res = await callPartnersApi(`/api/coach/partners/${partner.id}`, "PATCH", { accountEmail: emailToLink });
    setLinking(false);
    if (!res.success) return setLinkMsg({ ok: false, text: res.error || "Could not link." });
    setEmail("");
    setLinkMsg({ ok: true, text: emailToLink ? "Linked ✓" : "Unlinked." });
    onChanged();
  }

  function saveDeliverables(list: PartnerDeliverable[]) {
    return save({ deliverables: list });
  }

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      setMsg("Couldn't copy — select and copy it manually.");
    }
  }

  const target = shareEvents.find((e) => e.id === linkEvent) ?? shareEvents[0];
  const link = target && typeof window !== "undefined" ? `${window.location.origin}/events/${target.slug}?ref=${partner.code}` : "";

  async function remove() {
    if (!window.confirm(`Delete ${partner.name}? Past sign-ups keep the code for your records.`)) return;
    const res = await callPartnersApi(`/api/coach/partners/${partner.id}`, "DELETE");
    if (!res.success) return setMsg(res.error || "Could not delete.");
    onChanged();
  }

  return (
    <div className={`rounded-2xl bg-[#0a0a0a] border p-5 space-y-4 ${partner.active ? "border-white/8" : "border-white/5 opacity-60"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-black text-lg flex items-center gap-2">
            {partner.name}
            <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full border border-[#D4AF37]/40 text-[#D4AF37]">{partner.kind}</span>
          </p>
          {partner.contact && <p className="text-xs text-white/40 mt-0.5">{partner.contact}</p>}
          <p className="text-xs text-white/35 mt-0.5">
            {scoped ? `Only: ${scoped.title}` : "All events"}
            {partner.free_entry && (partner.user_id ? " · free entry ✓" : " · free entry (needs a linked account)")}
          </p>
        </div>
        <button onClick={() => copy(partner.code, "code")} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-black tracking-wider">
          {partner.code} {copied === "code" ? <Check size={14} /> : <Copy size={14} />}
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          ["Sign-ups", String(partner.stats.signups)],
          ["Confirmed", String(partner.stats.paid)],
          ["Revenue", formatMoney(partner.stats.revenue)],
          ["Discounts", formatMoney(partner.stats.discountGiven)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-white/[0.03] py-2">
            <p className="font-black">{value}</p>
            <p className="text-[10px] text-white/40">{label}</p>
          </div>
        ))}
      </div>

      {shareEvents.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2">
          {shareEvents.length > 1 && (
            <select value={linkEvent} onChange={(e) => setLinkEvent(e.target.value)} className="field-premium text-xs sm:w-56">
              {shareEvents.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
            </select>
          )}
          <button onClick={() => copy(link, "link")} className="text-xs px-4 py-2.5 rounded-xl border border-white/10 text-white/70 hover:text-white flex items-center justify-center gap-2">
            {copied === "link" ? <Check size={13} /> : <Copy size={13} />} Copy share link (code pre-filled)
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3 pt-3 border-t border-white/6">
        <label className="text-xs text-white/40">Discount %
          <input value={percent} onChange={(e) => setPercent(e.target.value)} inputMode="numeric" className="field-premium text-sm w-24 mt-1 block" />
        </label>
        <button onClick={() => save({ discountPercent: percent })} className="text-xs px-3 py-2.5 rounded-xl border border-white/10 text-white/70">Save %</button>
        <div className="text-xs text-white/40 flex-1 min-w-[220px]">
          <label>Link their account (email)
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email they signed up with" className="field-premium text-sm mt-1 block w-full" />
          </label>
          <p className={`mt-1.5 ${partner.user_id ? "text-green-400" : "text-white/35"}`}>
            {partner.user_id ? `Linked account: ${partner.account_email ?? "✓"}` : "No account linked yet"}
          </p>
        </div>
        <button disabled={linking || !email.trim()} onClick={() => linkAccount(email)} className="text-xs px-3 py-2.5 rounded-xl border border-white/10 text-white/70 disabled:opacity-40">
          {linking ? "Linking…" : "Link"}
        </button>
        {partner.user_id && (
          <button disabled={linking} onClick={() => linkAccount("")} className="text-xs px-3 py-2.5 rounded-xl border border-white/10 text-white/40 hover:text-[#ff4d45]">Unlink</button>
        )}
        {linkMsg && (
          <p className={`basis-full text-sm font-semibold ${linkMsg.ok ? "text-green-400" : "text-[#ff4d45]"}`}>{linkMsg.text}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-4 text-sm text-white/60">
        <label className="flex items-center gap-2"><input type="checkbox" checked={partner.active} onChange={(e) => save({ active: e.target.checked })} className="accent-[#D4AF37]" /> Code active</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={partner.free_entry} onChange={(e) => save({ freeEntry: e.target.checked })} className="accent-[#D4AF37]" /> Joins free</label>
      </div>

      <div className="pt-3 border-t border-white/6">
        <p className="text-xs font-bold text-white/50 mb-2">Deliverables {partner.deliverables.length > 0 && `· ${doneCount}/${partner.deliverables.length} done`}</p>
        <ul className="space-y-1.5">
          {partner.deliverables.map((d) => (
            <li key={d.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={d.done} className="accent-[#D4AF37]"
                onChange={(e) => saveDeliverables(partner.deliverables.map((x) => (x.id === d.id ? { ...x, done: e.target.checked } : x)))} />
              <span className={`flex-1 ${d.done ? "line-through text-white/30" : "text-white/70"}`}>{d.label}</span>
              <button aria-label="Remove" onClick={() => saveDeliverables(partner.deliverables.filter((x) => x.id !== d.id))} className="text-white/25 hover:text-[#ff4d45]"><Trash2 size={13} /></button>
            </li>
          ))}
        </ul>
        <form className="flex gap-2 mt-2" onSubmit={(e) => {
          e.preventDefault();
          if (!newItem.trim()) return;
          saveDeliverables([...partner.deliverables, { id: crypto.randomUUID(), label: newItem.trim(), done: false }]).then(() => setNewItem(""));
        }}>
          <input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="e.g. 3 Instagram stories per week" className="field-premium text-sm flex-1" />
          <button className="px-3 rounded-xl border border-[#D4AF37]/40 text-[#D4AF37]" aria-label="Add deliverable"><Plus size={15} /></button>
        </form>
      </div>

      {msg && <p className="text-[#ff4d45] text-sm">{msg}</p>}
      <button onClick={remove} className="text-xs text-white/30 hover:text-[#ff4d45] flex items-center gap-1.5"><Trash2 size={12} /> Delete partner</button>
    </div>
  );
}
