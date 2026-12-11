"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import PartnerForm from "@/components/partners/PartnerForm";
import PartnerCard from "@/components/partners/PartnerCard";
import type { EventOption, PartnerRow } from "@/components/partners/partner-types";

export default function CoachPartnersPage() {
  const [partners, setPartners] = useState<PartnerRow[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const fetchAll = useCallback(async () => {
    const [res, ev] = await Promise.all([
      fetch("/api/coach/partners").then((r) => r.json()).catch(() => null),
      supabase.from("events").select("id, slug, title, status").order("start_date", { ascending: false }),
    ]);
    return { res, events: (ev.data ?? []) as EventOption[] };
  }, []);

  const apply = useCallback((d: Awaited<ReturnType<typeof fetchAll>>) => {
    if (d.res?.success) {
      setPartners(d.res.partners as PartnerRow[]);
      setError("");
    } else {
      setError(d.res?.error || "Could not load partners.");
    }
    setEvents(d.events);
    setLoading(false);
  }, []);

  const load = useCallback(() => fetchAll().then(apply), [fetchAll, apply]);

  useEffect(() => {
    fetchAll().then(apply);
  }, [fetchAll, apply]);

  const totals = partners.reduce(
    (t, p) => ({ signups: t.signups + p.stats.signups, paid: t.paid + p.stats.paid }),
    { signups: 0, paid: 0 },
  );

  return (
    <div className="pb-12 space-y-6 max-w-4xl">
      <div>
        <p className="section-label mb-2">Marketing</p>
        <h1 className="text-3xl font-black">Ambassadors &amp; Creators</h1>
        <p className="text-white/45 text-sm mt-2">
          Each partner gets a code. Anyone who types it when joining gets the discount
          (ambassadors 15%, creators 10% by default). Codes work on every event, including future ones.
          {partners.length > 0 && <> · <span className="text-white/70">{totals.signups} sign-ups, {totals.paid} confirmed</span></>}
        </p>
      </div>

      <PartnerForm events={events} onCreated={(i) => {
        setNotice(i.warning ? { ok: false, text: `Created ${i.name} (code ${i.code}). ${i.warning}` } : { ok: true, text: `Created ${i.name} — code ${i.code}` });
        load();
      }} />
      {notice && (
        <p className={`text-sm font-semibold rounded-xl px-4 py-3 border ${notice.ok ? "text-green-400 border-green-500/30 bg-green-500/5" : "text-[#D4AF37] border-[#D4AF37]/30 bg-[#D4AF37]/5"}`}>
          {notice.text}
        </p>
      )}
      {error && <p className="text-[#ff4d45] text-sm">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-[#D4AF37]" /></div>
      ) : partners.length === 0 ? (
        <div className="rounded-2xl border border-white/6 bg-[#0a0a0a] p-10 text-center text-white/50 text-sm">
          No partners yet. Add your first ambassador above 🔥
        </div>
      ) : (
        <div className="space-y-4">
          {partners.map((p) => <PartnerCard key={p.id} partner={p} events={events} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}
