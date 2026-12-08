import type { Metadata } from "next";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import EventCard from "@/components/events/EventCard";
import { getSupabasePublic } from "@/lib/supabase-server";
import type { NeoEvent } from "@/lib/events/types";
import { eventPhase } from "@/lib/events/utils";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Events & Challenges | NeoCoaching",
  description:
    "Join NeoCoaching challenges, run clubs and bootcamps. Train with a community, climb the leaderboard, earn badges.",
};

export default async function EventsPage() {
  const { data } = await getSupabasePublic()
    .from("events")
    .select("*")
    .eq("status", "published")
    .order("start_date", { ascending: true });

  const events = (data ?? []) as NeoEvent[];
  const current = events.filter((e) => eventPhase(e) !== "ended");
  const past = events.filter((e) => eventPhase(e) === "ended").reverse().slice(0, 6);

  return (
    <main className="bg-black text-white min-h-screen">
      <Navbar />
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-36 pb-24">
        <p className="section-label mb-4">Events &amp; Challenges</p>
        <h1 className="text-4xl sm:text-6xl font-black tracking-tight max-w-3xl">
          Train Together. <span className="gold-gradient">Win Together.</span>
        </h1>
        <p className="text-white/45 mt-5 max-w-xl">
          Time-boxed challenges, run clubs and bootcamps with a live leaderboard, badges and Coach Neo in your corner.
          Coaching clients get member pricing.
        </p>

        <div className="mt-16">
          {current.length === 0 ? (
            <div className="rounded-3xl border border-white/6 bg-[#0a0a0a] p-12 text-center">
              <p className="text-xl font-black">New challenges are dropping soon.</p>
              <p className="text-white/45 text-sm mt-2">Grab a free plan in the meantime and be ready.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {current.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          )}
        </div>

        {past.length > 0 && (
          <div className="mt-24">
            <h2 className="text-2xl font-black mb-6 text-white/80">Past Events</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 opacity-70">
              {past.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          </div>
        )}
      </section>
      <Footer />
    </main>
  );
}
