"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Loader2, Trophy } from "lucide-react";
import { supabase } from "@/lib/supabase";
import EventCard from "@/components/events/EventCard";
import type { EventParticipant, NeoEvent } from "@/lib/events/types";
import { eventDayNumber, eventPhase, eventTotalDays, todayStr } from "@/lib/events/utils";

type Joined = EventParticipant & { events: NeoEvent };

const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Payment needed",
  payment_submitted: "Awaiting confirmation",
  active: "",
};

export default function MyEventsPage() {
  const [loading, setLoading] = useState(true);
  const [joined, setJoined] = useState<Joined[]>([]);
  const [open, setOpen] = useState<NeoEvent[]>([]);

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const [mine, upcoming] = await Promise.all([
        supabase
          .from("event_participants")
          .select("*, events(*)")
          .eq("user_id", session.user.id)
          .in("status", ["active", "pending_payment", "payment_submitted"])
          .order("joined_at", { ascending: false }),
        supabase
          .from("events")
          .select("*")
          .eq("status", "published")
          .gte("end_date", todayStr())
          .order("start_date", { ascending: true }),
      ]);

      const mineRows = (mine.data ?? []) as Joined[];
      const joinedIds = new Set(mineRows.map((r) => r.event_id));
      setJoined(mineRows);
      setOpen(((upcoming.data ?? []) as NeoEvent[]).filter((e) => !joinedIds.has(e.id)));
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return <div className="flex justify-center py-32"><Loader2 className="animate-spin text-[#D4AF37]" size={28} /></div>;
  }

  return (
    <div className="pb-12 space-y-12">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <p className="section-label mb-2">Community</p>
        <h1 className="text-3xl font-black mb-1">Events &amp; Challenges</h1>
        <p className="text-white/35 text-sm">Your challenges, your rank, your badges.</p>
      </motion.div>

      {/* My events */}
      <div>
        <h2 className="text-lg font-bold mb-4">My Events</h2>
        {joined.length === 0 ? (
          <div className="rounded-2xl border border-white/6 bg-[#0a0a0a] p-8 text-center">
            <Trophy className="mx-auto text-[#D4AF37]/40 mb-3" size={32} />
            <p className="text-white/50 text-sm">You haven&apos;t joined any events yet. Pick one below 👇</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {joined.map((j) => {
              const e = j.events;
              const phase = eventPhase(e);
              const day = eventDayNumber(e);
              const total = eventTotalDays(e);
              const href = j.status === "active" ? `/dashboard/events/${e.slug}` : `/events/${e.slug}`;
              return (
                <Link
                  key={j.id}
                  href={href}
                  className="group rounded-2xl border border-[#D4AF37]/20 bg-gradient-to-br from-[#1a1200] to-[#0a0a0a] p-5 hover:border-[#D4AF37]/40 transition"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-black text-white">{e.title}</p>
                    {STATUS_LABEL[j.status] && (
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-[#E10600]/15 text-[#ff4d45] shrink-0">
                        {STATUS_LABEL[j.status]}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-white/45 mt-1">
                    {phase === "upcoming" && "Starts soon — get ready"}
                    {phase === "live" && `Day ${day} of ${total}`}
                    {phase === "ended" && "Finished — see final results"}
                  </p>
                  <div className="progress-bar-track mt-4">
                    <div className="progress-bar-fill" style={{ width: `${(day / total) * 100}%` }} />
                  </div>
                  <p className="text-xs font-bold text-[#D4AF37] mt-4 group-hover:translate-x-1 transition-transform">
                    {j.status === "active" ? "Open dashboard →" : "Complete payment →"}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Open events */}
      {open.length > 0 && (
        <div>
          <h2 className="text-lg font-bold mb-4">Open For Entry</h2>
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
            {open.map((e) => <EventCard key={e.id} event={e} />)}
          </div>
        </div>
      )}
    </div>
  );
}
