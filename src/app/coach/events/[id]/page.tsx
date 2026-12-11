"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { showToast } from "@/components/ui/toast";
import EventForm from "@/components/events/EventForm";
import { LeaderboardTable } from "@/components/events/ChallengeWidgets";
import CoachTransformationRow from "@/components/events/CoachTransformationRow";
import DeleteEventSection from "@/components/events/DeleteEventSection";
import type { EventParticipant, LeaderboardEntry, NeoEvent } from "@/lib/events/types";
import { formatMoney } from "@/lib/events/utils";

type ParticipantRow = EventParticipant & {
  profiles: { full_name: string | null; email: string | null; whatsapp: string | null } | null;
};

type Tab = "people" | "leaderboard" | "transformation" | "edit";

const STATUS_STYLE: Record<string, string> = {
  active: "bg-green-500/10 text-green-400",
  payment_submitted: "bg-[#E10600]/15 text-[#ff4d45]",
  pending_payment: "bg-[#D4AF37]/10 text-[#D4AF37]",
  rejected: "bg-white/5 text-white/30",
  withdrawn: "bg-white/5 text-white/30",
};

export default function CoachEventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<NeoEvent | null>(null);
  const [people, setPeople] = useState<ParticipantRow[]>([]);
  const [board, setBoard] = useState<LeaderboardEntry[] | null>(null);
  const [tab, setTab] = useState<Tab>("people");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchAll = useCallback(
    () =>
      Promise.all([
        supabase.from("events").select("*").eq("id", id).maybeSingle(),
        supabase
          .from("event_participants")
          .select("*, profiles(full_name, email, whatsapp)")
          .eq("event_id", id)
          .order("joined_at", { ascending: true }),
      ]),
    [id],
  );

  const apply = useCallback(([ev, ps]: Awaited<ReturnType<typeof fetchAll>>) => {
    setEvent(ev.data as NeoEvent | null);
    setPeople((ps.data ?? []) as ParticipantRow[]);
    setLoading(false);
  }, []);

  const load = () => fetchAll().then(apply);

  useEffect(() => {
    fetchAll().then(apply);
  }, [fetchAll, apply]);

  useEffect(() => {
    if ((tab !== "leaderboard" && tab !== "transformation") || !event) return;
    fetch(`/api/events/${event.slug}/leaderboard`)
      .then((r) => r.json())
      .then((j) => setBoard(j.success ? j.leaderboard : []));
  }, [tab, event]);

  async function act(participantId: string, action: "approve" | "reject" | "remove" | "reinstate") {
    setBusyId(participantId);
    const res = await fetch("/api/coach/events/participants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId, action }),
    });
    const json = await res.json();
    setBusyId(null);
    if (!json.success) return showToast(json.error || "Failed.", "error");
    showToast(action === "approve" ? "Payment confirmed — they're in ✅" : "Updated.", "success");
    load();
  }

  function reloadBoard() {
    load();
    if (!event) return;
    fetch(`/api/events/${event.slug}/leaderboard`)
      .then((r) => r.json())
      .then((j) => setBoard(j.success ? j.leaderboard : []));
  }

  if (loading) return <div className="flex justify-center py-32"><Loader2 className="animate-spin text-[#D4AF37]" /></div>;
  if (!event) return <p className="text-white/40 text-center py-32">Event not found.</p>;

  const active = people.filter((p) => p.status === "active");
  const revenue = active.reduce((s, p) => s + Number(p.amount_due), 0);
  const toConfirm = people.filter((p) => p.status === "payment_submitted").length;
  const nonClients = active.filter((p) => !p.is_client_at_join).length;

  return (
    <div className="pb-12 max-w-4xl space-y-6">
      <Link href="/coach/events" className="inline-flex items-center gap-1.5 text-white/40 hover:text-white text-sm transition">
        <ArrowLeft size={14} /> Events
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-black">{event.title}</h1>
        {event.status === "published" && (
          <Link href={`/events/${event.slug}`} target="_blank" className="text-sm text-[#D4AF37] flex items-center gap-1.5">
            View public page <ExternalLink size={13} />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ["Active", active.length],
          ["To confirm", toConfirm],
          ["Non-clients (leads)", nonClients],
          ["Revenue", formatMoney(revenue, event.currency)],
        ].map(([l, v]) => (
          <div key={l} className="bg-[#0a0a0a] border border-white/6 rounded-2xl p-4">
            <p className="text-2xl font-black">{v}</p>
            <p className="text-xs text-white/40 mt-1">{l}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-1 p-1 bg-white/[0.03] rounded-xl w-fit">
        {(["people", "leaderboard", ...(event.transformation_enabled ? ["transformation"] : []), "edit"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-bold capitalize transition ${tab === t ? "bg-[#D4AF37] text-black" : "text-white/50 hover:text-white"}`}
          >
            {t === "people" ? `Participants (${people.length})` : t}
          </button>
        ))}
      </div>

      {tab === "people" && (
        <div className="space-y-2">
          {people.length === 0 && <p className="text-white/40 text-sm py-8 text-center">Nobody has joined yet.</p>}
          {people.map((p) => (
            <div key={p.id} className="p-4 rounded-2xl bg-[#0a0a0a] border border-white/6 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-white">
                  {p.profiles?.full_name || "Unknown"}{" "}
                  <span className="text-[10px] uppercase tracking-wider text-white/35 ml-1">
                    {p.is_client_at_join ? "Client" : "Non-client"}
                  </span>
                </p>
                <p className="text-xs text-white/40 truncate">
                  {p.profiles?.email} {p.profiles?.whatsapp && `· ${p.profiles.whatsapp}`}
                </p>
                <p className="text-xs text-white/50 mt-1">
                  {formatMoney(Number(p.amount_due), event.currency)}
                  {p.referral_code && <> · Code: <span className="text-[#D4AF37]">{p.referral_code}</span> (−{p.referral_discount_percent}%)</>}
                  {p.payment_reference && <> · Ref: <span className="text-white">{p.payment_reference}</span></>}
                </p>
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full w-fit ${STATUS_STYLE[p.status]}`}>
                {p.status.replace("_", " ")}
              </span>
              <div className="flex gap-2">
                {busyId === p.id ? (
                  <Loader2 size={16} className="animate-spin text-[#D4AF37]" />
                ) : (
                  <>
                    {(p.status === "payment_submitted" || p.status === "pending_payment") && (
                      <>
                        <button onClick={() => act(p.id, "approve")} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-green-500/15 text-green-400 hover:bg-green-500/25">Confirm paid</button>
                        <button onClick={() => act(p.id, "reject")} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white/5 text-white/50 hover:text-white">Reject</button>
                      </>
                    )}
                    {p.status === "active" && (
                      <button onClick={() => confirm("Remove this person from the event?") && act(p.id, "remove")} className="px-3 py-1.5 rounded-lg text-xs font-bold text-red-400 hover:bg-red-500/10">Remove</button>
                    )}
                    {(p.status === "rejected" || p.status === "withdrawn") && (
                      <button onClick={() => act(p.id, "reinstate")} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white/5 text-white/60 hover:text-white">Reinstate</button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "transformation" &&
        (board === null ? (
          <div className="flex justify-center py-16"><Loader2 className="animate-spin text-[#D4AF37]" /></div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-white/40">
              Scored automatically from check-in weights as % of a healthy goal. Fix a goal or start weight here, or
              set final points to verify a result (needed for recomp). Clear the points box to go back to automatic.
            </p>
            {people
              .filter((p) => p.status === "active")
              .map((p) => (
                <CoachTransformationRow
                  key={`${p.id}-${p.goal}-${p.start_weight}-${p.transformation_override_points}`}
                  participant={p}
                  name={p.profiles?.full_name || "Unknown"}
                  live={board.find((b) => b.userId === p.user_id)?.transformation ?? null}
                  onSaved={reloadBoard}
                />
              ))}
          </div>
        ))}

      {tab === "leaderboard" &&
        (board === null ? (
          <div className="flex justify-center py-16"><Loader2 className="animate-spin text-[#D4AF37]" /></div>
        ) : board.length === 0 ? (
          <p className="text-white/40 text-sm py-8 text-center">No active participants yet.</p>
        ) : (
          <LeaderboardTable entries={board} />
        ))}

      {tab === "edit" && (
        <div className="space-y-8">
          <EventForm event={event} />
          <DeleteEventSection event={event} participantCount={people.length} />
        </div>
      )}
    </div>
  );
}
