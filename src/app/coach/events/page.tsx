"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Plus, Star } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { NeoEvent } from "@/lib/events/types";
import { EVENT_TYPE_LABEL, eventPhase, formatDateRange } from "@/lib/events/utils";

type Row = NeoEvent & { event_participants: { status: string }[] };

export default function CoachEventsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("events")
      .select("*, event_participants(status)")
      .order("start_date", { ascending: false })
      .then(({ data }) => {
        setRows((data ?? []) as Row[]);
        setLoading(false);
      });
  }, []);

  return (
    <div className="pb-12 space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="section-label mb-2">Community</p>
          <h1 className="text-3xl font-black">Events &amp; Challenges</h1>
        </div>
        <Link href="/coach/events/new" className="btn-gold text-sm px-5 py-2.5 flex items-center gap-2">
          <Plus size={15} /> New Event
        </Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-24"><Loader2 className="animate-spin text-[#D4AF37]" /></div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-white/6 bg-[#0a0a0a] p-10 text-center text-white/50 text-sm">
          No events yet. Create your first challenge 🔥
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((e) => {
            const active = e.event_participants.filter((p) => p.status === "active").length;
            const toConfirm = e.event_participants.filter((p) => p.status === "payment_submitted").length;
            const phase = eventPhase(e);
            return (
              <Link
                key={e.id}
                href={`/coach/events/${e.id}`}
                className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 p-4 rounded-2xl bg-[#0a0a0a] border border-white/6 hover:border-[#D4AF37]/30 transition"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-white flex items-center gap-2">
                    {e.featured && <Star size={13} className="text-[#D4AF37] fill-[#D4AF37]" />}
                    {e.title}
                  </p>
                  <p className="text-xs text-white/40 mt-0.5">
                    {EVENT_TYPE_LABEL[e.type]} · {formatDateRange(e.start_date, e.end_date)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
                  <span className={`px-2 py-1 rounded-full ${e.status === "published" ? "bg-green-500/10 text-green-400" : "bg-white/5 text-white/40"}`}>
                    {e.status}
                  </span>
                  {e.status === "published" && <span className="px-2 py-1 rounded-full bg-white/5 text-white/50">{phase}</span>}
                  <span className="px-2 py-1 rounded-full bg-[#D4AF37]/10 text-[#D4AF37]">{active} in</span>
                  {toConfirm > 0 && (
                    <span className="px-2 py-1 rounded-full bg-[#E10600]/15 text-[#ff4d45]">{toConfirm} to confirm</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
