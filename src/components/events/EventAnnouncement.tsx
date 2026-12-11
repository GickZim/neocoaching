"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Trophy, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import PromoCountdown from "@/components/PromoCountdown";
import type { NeoEvent } from "@/lib/events/types";
import { earlyBirdBanner, eventPhase, formatMoney, priceFor, todayStr } from "@/lib/events/utils";

const STORAGE_KEY = "neo_event_popup_dismissed";
const FIRST_DELAY_MS = 6_000; // first appearance after opening the site
const SNOOZE_MS = 60_000; // "Not now" -> comes back after 1 minute

/** X button = never show this event's popup again on this device. */
function wasDismissed(eventId: string): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw) as Record<string, number>;
    return Boolean(map[eventId]);
  } catch {
    return false;
  }
}

function rememberDismiss(eventId: string) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[eventId] = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* storage blocked — popup may show again on the next visit */
  }
}

/**
 * Slide-in card (bottom corner) for the FEATURED event.
 * Not a full-screen popup: Google penalises intrusive mobile interstitials.
 * Appears 6s after the site opens (never on scroll or tap).
 * "Not now" -> returns after 1 minute. X (or Join) -> never again for that event.
 */
export default function EventAnnouncement() {
  const [event, setEvent] = useState<NeoEvent | null>(null);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [snoozes, setSnoozes] = useState(0);

  useEffect(() => {
    supabase
      .from("events")
      .select("*")
      .eq("status", "published")
      .eq("featured", true)
      .gte("end_date", todayStr())
      .order("start_date", { ascending: true })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data && !wasDismissed(data.id)) setEvent(data as NeoEvent);
      });
  }, []);

  // One timer: first show after 6s, then after every "Not now" wait 1 minute.
  useEffect(() => {
    if (!event || dismissed || open) return;
    const timer = setTimeout(() => setOpen(true), snoozes === 0 ? FIRST_DELAY_MS : SNOOZE_MS);
    return () => clearTimeout(timer);
  }, [event, dismissed, open, snoozes]);

  function closeForever() {
    if (event) rememberDismiss(event.id);
    setDismissed(true);
    setOpen(false);
  }

  function notNow() {
    setOpen(false);
    setSnoozes((n) => n + 1);
  }

  if (!event) return null;
  const phase = eventPhase(event);
  const price = priceFor(event, false);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ type: "spring", damping: 22, stiffness: 260 }}
          className="fixed z-[70] bottom-4 left-4 right-4 sm:left-6 sm:right-auto sm:w-[360px] rounded-3xl overflow-hidden border border-[#D4AF37]/30 bg-[#0a0a0a] shadow-[0_20px_60px_rgba(0,0,0,0.7),0_0_40px_rgba(212,175,55,0.12)]"
          role="dialog"
          aria-label={`${event.title} announcement`}
        >
          <button onClick={closeForever} aria-label="Close" className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/60 text-white/60 hover:text-white">
            <X size={14} />
          </button>
          <div className="relative h-24 bg-gradient-to-br from-[#1a1200] to-black">
            {event.cover_image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={event.cover_image_url} alt="" className="absolute inset-0 w-full h-full object-cover opacity-50" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] to-transparent" />
            <p className="absolute bottom-3 left-5 flex items-center gap-1.5 text-[10px] font-black tracking-[0.2em] uppercase text-[#D4AF37]">
              <Trophy size={12} /> {phase === "live" ? "Happening now" : "New challenge"}
            </p>
          </div>
          <div className="p-5 pt-3">
            <p className="text-lg font-black leading-tight">{event.title}</p>
            {event.tagline && <p className="text-white/45 text-sm mt-1 line-clamp-2">{event.tagline}</p>}
            {earlyBirdBanner(event) && (
              <p className="text-xs font-bold text-[#ff4d45] mt-2">🔥 {earlyBirdBanner(event)}</p>
            )}
            {phase === "upcoming" && (
              <p className="text-xs text-white/40 mt-3">
                Starts in{" "}
                <span className="text-[#D4AF37] font-bold">
                  <PromoCountdown endDate={`${event.start_date}T00:00:00Z`} />
                </span>
              </p>
            )}
            <div className="flex items-center gap-3 mt-4">
              <Link href={`/events/${event.slug}`} onClick={closeForever} className="btn-gold text-sm px-5 py-2.5 flex-1 text-center">
                {price === 0 ? "Join Free" : `Join · ${formatMoney(price, event.currency)}`}
              </Link>
              <button onClick={notNow} className="text-xs text-white/40 hover:text-white">Not now</button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
