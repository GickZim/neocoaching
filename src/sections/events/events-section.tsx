"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { supabase } from "@/lib/supabase";
import EventCard from "@/components/events/EventCard";
import type { NeoEvent } from "@/lib/events/types";
import { todayStr } from "@/lib/events/utils";

/** Homepage section — hides itself completely when nothing is on. */
export default function EventsSection() {
  const [events, setEvents] = useState<NeoEvent[]>([]);

  useEffect(() => {
    supabase
      .from("events")
      .select("*")
      .eq("status", "published")
      .gte("end_date", todayStr())
      .order("start_date", { ascending: true })
      .limit(3)
      .then(({ data }) => setEvents((data ?? []) as NeoEvent[]));
  }, []);

  if (!events.length) return null;

  return (
    <section id="events" className="bg-black text-white py-28 relative scroll-mt-20">
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#E10600]/[0.03] to-transparent pointer-events-none" />
      <div className="max-w-7xl mx-auto px-5 sm:px-8 relative">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-14"
        >
          <div>
            <p className="section-label mb-4">Events &amp; Challenges</p>
            <h2 className="text-4xl sm:text-5xl font-black tracking-tight">
              Join The <span className="gold-gradient">Movement</span>
            </h2>
            <p className="text-white/45 mt-4 max-w-xl">
              Challenges, run clubs and bootcamps with a live leaderboard. Open to everyone — clients get member pricing.
            </p>
          </div>
          <Link href="/events" className="text-sm font-bold text-[#D4AF37] hover:underline shrink-0">
            View all events →
          </Link>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((e, i) => (
            <motion.div
              key={e.id}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: i * 0.12 }}
            >
              <EventCard event={e} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
