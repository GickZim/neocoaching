import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin, Trophy } from "lucide-react";
import Footer from "@/components/layout/footer";
import PromoCountdown from "@/components/PromoCountdown";
import JoinEventPanel from "@/components/events/JoinEventPanel";
import EventLiveStats from "@/components/events/EventLiveStats";
import { getSupabasePublic } from "@/lib/supabase-server";
import { POINT_RULES } from "@/lib/events/badges";
import type { NeoEvent } from "@/lib/events/types";
import {
  EVENT_TYPE_LABEL,
  eventDayNumber,
  eventPhase,
  eventTotalDays,
  formatDateRange,
  formatMoney,
  priceFor,
  earlyBirdBanner,
} from "@/lib/events/utils";

export const revalidate = 60;

async function getEvent(slug: string) {
  const { data } = await getSupabasePublic()
    .from("events")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  return (data as NeoEvent | null) ?? null;
}

// Rich link previews when the event is shared on WhatsApp / Instagram / Facebook.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) return { title: "Event not found | NeoCoaching" };
  const description = event.tagline || `${EVENT_TYPE_LABEL[event.type]} · ${formatDateRange(event.start_date, event.end_date)}`;
  return {
    title: `${event.title} | NeoCoaching`,
    description,
    openGraph: {
      title: event.title,
      description,
      images: event.cover_image_url ? [event.cover_image_url] : ["/images/neo-hero.jpg"],
    },
  };
}

export default async function EventDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) notFound();

  const phase = eventPhase(event);
  const totalDays = eventTotalDays(event);
  const isChallenge = event.type === "challenge" || event.type === "bootcamp";
  const nonClient = priceFor(event, false);
  const client = priceFor(event, true);

  return (
    <main className="bg-black text-white min-h-screen">

      {/* Hero */}
      <section className="relative pt-32 pb-16 overflow-hidden">
        {event.cover_image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.cover_image_url} alt="" className="absolute inset-0 w-full h-full object-cover opacity-25" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/80 to-black" />
        <div className="relative max-w-6xl mx-auto px-5 sm:px-8">
          <Link href="/events" className="inline-flex items-center gap-1.5 text-white/40 hover:text-white text-sm mb-8 transition">
            <ArrowLeft size={14} /> All events
          </Link>
          <p className="section-label mb-3">
            {EVENT_TYPE_LABEL[event.type]} · {totalDays} days
          </p>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight max-w-3xl">{event.title}</h1>
          {event.tagline && <p className="text-white/55 text-lg mt-4 max-w-2xl">{event.tagline}</p>}

          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-6 text-sm text-white/60">
            <span className="flex items-center gap-2"><CalendarDays size={15} className="text-[#D4AF37]" />{formatDateRange(event.start_date, event.end_date)}</span>
            {event.location && <span className="flex items-center gap-2"><MapPin size={15} className="text-[#D4AF37]" />{event.location}</span>}
          </div>

          {phase === "upcoming" && (
            <div className="inline-flex items-center gap-3 mt-8 px-5 py-3 rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/25">
              <span className="text-xs uppercase tracking-widest text-white/50">Starts in</span>
              <span className="text-[#D4AF37] font-black"><PromoCountdown endDate={`${event.start_date}T00:00:00Z`} /></span>
            </div>
          )}
          {phase === "live" && (
            <p className="inline-flex mt-8 px-5 py-3 rounded-2xl bg-[#E10600]/10 border border-[#E10600]/30 text-[#ff4d45] font-bold text-sm">
              ● Live now — Day {eventDayNumber(event)} of {totalDays}
            </p>
          )}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-24 grid lg:grid-cols-[1fr_380px] gap-10 items-start">
        {/* Left: details */}
        <div className="space-y-10 min-w-0">
          <EventLiveStats slug={event.slug} showPodium={isChallenge && phase !== "upcoming"} />

          {event.description && (
            <div>
              <h2 className="text-2xl font-black mb-4">About this {EVENT_TYPE_LABEL[event.type].toLowerCase()}</h2>
              <p className="text-white/60 leading-relaxed whitespace-pre-line">{event.description}</p>
            </div>
          )}

          {isChallenge && (
            <div>
              <h2 className="text-2xl font-black mb-2">How you win</h2>
              <p className="text-white/45 text-sm mb-5">
                We reward consistency, not crash diets. Body stats stay private between you and Coach Neo.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  ["💪", `+${POINT_RULES.workout}`, "Workout logged"],
                  ["🥗", `+${POINT_RULES.meal}`, "Meal plan followed"],
                  ["💧", `+${POINT_RULES.hydration}`, "2L+ water"],
                  ["📋", `+${POINT_RULES.checkin}`, "Weekly check-in"],
                  ["🔥", `+${POINT_RULES.streakBonus}`, "Streak bonus (3+ days)"],
                  ["⛔", `${POINT_RULES.dailyCap} max`, "Points per day"],
                ].map(([emoji, pts, label]) => (
                  <div key={label} className="bg-[#0a0a0a] border border-white/6 rounded-2xl p-4">
                    <p className="text-xl">{emoji}</p>
                    <p className="text-lg font-black text-[#D4AF37] mt-1">{pts}</p>
                    <p className="text-xs text-white/45">{label}</p>
                  </div>
                ))}
              </div>

              {event.transformation_enabled && (
                <div className="mt-4 rounded-2xl border border-[#D4AF37]/20 bg-[#D4AF37]/[0.04] p-5">
                  <p className="font-bold text-white">
                    📈 Transformation points: up to <span className="text-[#D4AF37]">+{event.transformation_max_points}</span>
                  </p>
                  <p className="text-sm text-white/55 mt-2 leading-relaxed">
                    Pick your goal (lose fat, build muscle or recomp) when you join. Every weekly check-in updates your
                    progress points, scored as a % of a <strong className="text-white">healthy</strong> goal for your
                    body, so a 60 kg and a 120 kg athlete compete fairly. Going faster than a healthy pace earns nothing
                    extra. Your kg stay private; others only see the points.
                  </p>
                  <p className="text-xs text-white/40 mt-3">
                    Final awards: 👑 Consistency King · 💪 Best Transformation · 🥇 Overall Champion
                  </p>
                </div>
              )}
            </div>
          )}

          {event.prizes && (
            <div className="rounded-3xl border border-[#D4AF37]/25 bg-gradient-to-br from-[#1a1200] to-black p-6">
              <p className="flex items-center gap-2 section-label mb-3"><Trophy size={14} /> Prizes</p>
              <p className="text-white/75 whitespace-pre-line">{event.prizes}</p>
            </div>
          )}
        </div>

        {/* Right: join */}
        <aside className="lg:sticky lg:top-28 space-y-4">
          <div className="flex items-end gap-3 px-1">
            <p className="text-3xl font-black">
              {Number(event.price_non_client) > nonClient && (
                <span className="text-lg text-white/35 line-through font-semibold mr-2">
                  {formatMoney(Number(event.price_non_client), event.currency)}
                </span>
              )}
              {formatMoney(nonClient, event.currency)}
            </p>
            {nonClient > 0 && client < nonClient && (
              <p className="text-sm text-[#D4AF37] font-semibold mb-1">
                Clients {client === 0 ? "join free" : `pay ${formatMoney(client, event.currency)}`}
              </p>
            )}
          </div>
          {earlyBirdBanner(event) && (
            <p className="px-4 py-2.5 rounded-xl bg-[#E10600]/10 border border-[#E10600]/30 text-[#ff4d45] text-sm font-bold">
              🔥 {earlyBirdBanner(event)}
            </p>
          )}
          <Suspense fallback={<div className="h-64 rounded-3xl bg-[#0a0a0a] border border-white/6" />}>
              <JoinEventPanel event={event} />
            </Suspense>
        </aside>
      </section>

      <Footer />
    </main>
  );
}
