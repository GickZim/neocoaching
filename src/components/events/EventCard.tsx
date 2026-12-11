import Link from "next/link";
import { CalendarDays, MapPin, Trophy, Users } from "lucide-react";
import type { NeoEvent } from "@/lib/events/types";
import {
  EVENT_TYPE_LABEL,
  eventPhase,
  eventTotalDays,
  formatDateRange,
  formatMoney,
  priceFor,
  earlyBirdBanner,
} from "@/lib/events/utils";

const PHASE_STYLE = {
  upcoming: { label: "Starting soon", className: "bg-[#D4AF37]/15 text-[#D4AF37]" },
  live: { label: "● Live now", className: "bg-[#E10600]/15 text-[#ff4d45]" },
  ended: { label: "Ended", className: "bg-white/5 text-white/40" },
} as const;

export default function EventCard({
  event,
  href,
  footer,
}: {
  event: NeoEvent;
  href?: string;
  footer?: React.ReactNode;
}) {
  const phase = eventPhase(event);
  const nonClientPrice = priceFor(event, false);
  const clientPrice = priceFor(event, true);
  const days = eventTotalDays(event);

  return (
    <Link
      href={href ?? `/events/${event.slug}`}
      className="group card-premium rounded-3xl overflow-hidden flex flex-col"
    >
      {/* Cover */}
      <div className="relative h-44 bg-gradient-to-br from-[#1a1200] via-[#0d0d0d] to-black overflow-hidden">
        {event.cover_image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={event.cover_image_url}
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-70 group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Trophy size={56} className="text-[#D4AF37]/25" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
        <div className="absolute top-4 left-4 flex gap-2">
          <span className="px-2.5 py-1 rounded-full text-[10px] font-black tracking-widest uppercase bg-black/60 text-white/80 border border-white/10">
            {EVENT_TYPE_LABEL[event.type]}
          </span>
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black tracking-widest uppercase ${PHASE_STYLE[phase].className}`}>
            {PHASE_STYLE[phase].label}
          </span>
        </div>
        <p className="absolute bottom-4 left-5 right-5 text-[11px] font-bold tracking-[0.2em] uppercase text-[#D4AF37]">
          {days} {days === 1 ? "day" : "days"}
        </p>
      </div>

      {/* Body */}
      <div className="p-6 flex-1 flex flex-col">
        <h3 className="text-xl font-black text-white leading-tight">{event.title}</h3>
        {event.tagline && <p className="text-white/45 text-sm mt-2 leading-relaxed">{event.tagline}</p>}

        <div className="mt-4 space-y-2 text-sm text-white/55">
          <p className="flex items-center gap-2">
            <CalendarDays size={14} className="text-[#D4AF37]" />
            {formatDateRange(event.start_date, event.end_date)}
          </p>
          {event.location && (
            <p className="flex items-center gap-2">
              <MapPin size={14} className="text-[#D4AF37]" />
              {event.location}
            </p>
          )}
          {event.capacity && (
            <p className="flex items-center gap-2">
              <Users size={14} className="text-[#D4AF37]" />
              Limited to {event.capacity} spots
            </p>
          )}
        </div>

        <div className="divider-gold my-5" />

        <div className="flex items-end justify-between gap-3 mt-auto">
          <div>
            <p className="text-2xl font-black text-white leading-none">
              {Number(event.price_non_client) > nonClientPrice && (
                <span className="text-sm text-white/35 line-through font-semibold mr-2">
                  {formatMoney(Number(event.price_non_client), event.currency)}
                </span>
              )}
              {formatMoney(nonClientPrice, event.currency)}
            </p>
            {earlyBirdBanner(event) && (
              <p className="text-[11px] text-[#ff4d45] font-bold mt-1.5">🔥 {earlyBirdBanner(event)}</p>
            )}
            {nonClientPrice > 0 && clientPrice < nonClientPrice && (
              <p className="text-xs text-[#D4AF37] font-semibold mt-1.5">
                Clients: {formatMoney(clientPrice, event.currency)}
              </p>
            )}
          </div>
          {footer ?? (
            <span className="text-sm font-bold text-[#D4AF37] group-hover:translate-x-1 transition-transform">
              {phase === "ended" ? "See results →" : "View event →"}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
