"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Trophy, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import PromoCountdown from "@/components/PromoCountdown";
import type { NeoEvent } from "@/lib/events/types";
import { eventPhase, formatMoney, priceFor, todayStr } from "@/lib/events/utils";

const STORAGE_KEY = "neo_event_popup_dismissed";
const SNOOZE_DAYS = 7;

function wasDismissed(eventId: string): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw) as Record<string, number>;
    const at = map[eventId];
    return Boolean(at && Date.now() - at < SNOOZE_DAYS * 86_400_000);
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
    /* storage blocked — popup just shows again next visit */
  }
}

/**
 * Slide-in card (bottom corner) for the FEATURED event.
 * Not a full-screen popup: Google penalises intrusive mobile interstitials.
 * Appears after 6s or 35% scroll, once per visitor per 7 days.
 */
export default function EventAnnouncement() {
  const [event, setEvent] = useState<NeoEvent | null>(null);
  const [open, setOpen] = useState(false);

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

  useEffect(() => {
    if (!event) return;
    const show = () => setOpen(true);
    const timer = setTimeout(show, 6000);
    const onScroll = () => {
      const scrolled = window.scrollY / (document.body.scrollHeight - window.innerHeight);
      if (scrolled > 0.35) show();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [event]);

  function close() {
    if (event) rememberDismiss(event.id);
    setOpen(false);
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
          <button onClick={close} aria-label="Close" className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/60 text-white/60 hover:text-white">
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
            {phase === "upcoming" && (
              <p className="text-xs text-white/40 mt-3">
                Starts in{" "}
                <span className="text-[#D4AF37] font-bold">
                  <PromoCountdown endDate={`${event.start_date}T00:00:00Z`} />
                </span>
              </p>
            )}
            <div className="flex items-center gap-3 mt-4">
              <Link href={`/events/${event.slug}`} onClick={close} className="btn-gold text-sm px-5 py-2.5 flex-1 text-center">
                {price === 0 ? "Join Free" : `Join · ${formatMoney(price, event.currency)}`}
              </Link>
              <button onClick={close} className="text-xs text-white/40 hover:text-white">Not now</button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
