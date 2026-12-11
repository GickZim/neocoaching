"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle, Clock, Loader2, Lock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { EventParticipant, NeoEvent, TransformationGoal } from "@/lib/events/types";
import GoalFields from "./GoalFields";
import ReferralCodeField, { type AppliedCode } from "./ReferralCodeField";
import { eventPhase, formatMoney, priceWithCode } from "@/lib/events/utils";

type Mode = "signup" | "login";

export default function JoinEventPanel({ event }: { event: NeoEvent }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [isClient, setIsClient] = useState(false);
  const [participant, setParticipant] = useState<EventParticipant | null>(null);

  const [mode, setMode] = useState<Mode>("signup");
  const [form, setForm] = useState({ fullName: "", email: "", whatsapp: "", password: "" });
  const [reference, setReference] = useState("");
  const [goal, setGoal] = useState<TransformationGoal | "">("");
  const [startWeight, setStartWeight] = useState("");

  // Referral code — can arrive pre-filled from a shared link (?ref=CODE).
  const refFromLink = (useSearchParams().get("ref") ?? "").toUpperCase().slice(0, 24);
  const [code, setCode] = useState(refFromLink);
  const [applied, setApplied] = useState<AppliedCode | null>(null);
  const codeField = (
    <ReferralCodeField event={event} code={code} applied={applied} onCode={setCode} onApplied={setApplied} />
  );

  const goalFields = event.transformation_enabled && (
    <div className="mt-5 pt-5 border-t border-white/6">
      <GoalFields goal={goal} weight={startWeight} onGoal={setGoal} onWeight={setStartWeight} />
    </div>
  );

  const phase = eventPhase(event);

  const fetchState = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const uid = session?.user.id ?? null;
    if (!uid) return { uid, profile: null, part: null };
    const [{ data: profile }, { data: part }] = await Promise.all([
      supabase.from("profiles").select("role, access_expires_at").eq("id", uid).maybeSingle(),
      supabase.from("event_participants").select("*").eq("event_id", event.id).eq("user_id", uid).maybeSingle(),
    ]);
    return { uid, profile, part: part as EventParticipant | null };
  }, [event.id]);

  const applyState = useCallback((s: Awaited<ReturnType<typeof fetchState>>) => {
    setUserId(s.uid);
    setRole(s.profile?.role ?? null);
    setIsClient(
      s.profile?.role === "client" &&
        (!s.profile.access_expires_at || new Date(s.profile.access_expires_at) > new Date()),
    );
    setParticipant(s.part && !["withdrawn", "rejected"].includes(s.part.status) ? s.part : null);
    setLoading(false);
  }, []);

  const loadState = () => fetchState().then(applyState);

  useEffect(() => {
    fetchState().then(applyState);
  }, [fetchState, applyState]);

  async function join() {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/events/${event.slug}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(event.transformation_enabled ? { goal, startWeight } : {}),
        ...(code.trim() ? { code: code.trim() } : {}),
      }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.success) return setError(json.error || "Could not join.");
    setParticipant(json.participant);
  }

  function goalMissing() {
    if (event.transformation_enabled && !goal) {
      setError("Please choose your goal.");
      return true;
    }
    return false;
  }

  async function joinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (goalMissing()) return;
    await join();
  }

  async function authThenJoin(e: React.FormEvent) {
    e.preventDefault();
    if (goalMissing()) return;
    setBusy(true);
    setError("");

    if (mode === "signup") {
      const res = await fetch("/api/events/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!json.success) {
        setBusy(false);
        if (res.status === 409) setMode("login");
        return setError(json.error || "Could not create account.");
      }
    }

    const { error: loginError } = await supabase.auth.signInWithPassword({
      email: form.email.trim().toLowerCase(),
      password: form.password,
    });
    if (loginError) {
      setBusy(false);
      return setError(loginError.message.includes("Invalid") ? "Incorrect email or password." : loginError.message);
    }

    await loadState();
    await join();
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch(`/api/events/${event.slug}/payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.success) return setError(json.error || "Could not submit.");
    setParticipant(json.participant);
  }

  const shell = (children: React.ReactNode) => (
    <div className="bg-[#0a0a0a] border border-[#D4AF37]/20 rounded-3xl p-6 sm:p-7 glow-gold">{children}</div>
  );

  if (loading) return shell(<div className="flex justify-center py-8"><Loader2 className="animate-spin text-[#D4AF37]" /></div>);

  if (phase === "ended") {
    return shell(<p className="text-white/50 text-sm text-center">This event has ended. Watch this space for the next one 🔥</p>);
  }

  if (role === "coach") {
    return shell(
      <Link href="/coach/events" className="btn-gold block text-center text-sm">Manage in Coach Portal</Link>,
    );
  }

  const errorLine = error && <p className="text-[#ff4d45] text-sm mt-3">{error}</p>;

  /* ── Already in ── */
  if (participant?.status === "active") {
    return shell(
      <div className="text-center">
        <CheckCircle className="mx-auto text-green-400 mb-3" size={36} />
        <p className="text-lg font-black">You&apos;re in! 🎉</p>
        <p className="text-white/45 text-sm mt-1 mb-5">
          {phase === "upcoming" ? "We kick off soon — get ready." : "Your challenge dashboard is live."}
        </p>
        <Link href={`/dashboard/events/${event.slug}`} className="btn-gold block text-sm">Open My Challenge →</Link>
      </div>,
    );
  }

  if (participant?.status === "payment_submitted") {
    return shell(
      <div className="text-center">
        <Clock className="mx-auto text-[#D4AF37] mb-3" size={36} />
        <p className="text-lg font-black">Payment submitted</p>
        <p className="text-white/45 text-sm mt-1">
          Coach Neo will confirm your payment (ref: <span className="text-white">{participant.payment_reference}</span>)
          and unlock your spot shortly.
        </p>
      </div>,
    );
  }

  if (participant?.status === "pending_payment") {
    return shell(
      <form onSubmit={submitPayment}>
        <p className="section-label mb-2">Step 2 of 2 · Payment</p>
        <p className="text-3xl font-black">{formatMoney(Number(participant.amount_due), event.currency)}</p>
        <div className="mt-4 p-4 rounded-2xl bg-black/50 border border-white/8 text-sm text-white/70 whitespace-pre-line">
          {event.payment_instructions || "Payment details will be sent to you on WhatsApp."}
        </div>
        <label className="block text-xs text-white/40 mt-5 mb-1.5">Payment reference / transaction ID</label>
        <input required value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. EcoCash ref MP2412.1234.A56789" className="field-premium text-sm" />
        <button disabled={busy} className="btn-gold w-full mt-4 text-sm">
          {busy ? "Submitting…" : "I've Paid — Submit Reference"}
        </button>
        {errorLine}
      </form>,
    );
  }

  /* ── Logged in, not joined ── */
  const codePct = applied && !applied.codeNotNeeded ? applied.percent : null;
  const priced = priceWithCode(event, isClient, codePct);
  const myPrice = priced.price;
  const fullPrice = Number(event.price_non_client) || 0;
  const appliedLabel = [
    priced.earlyBird > 0 ? "early-bird" : "",
    priced.source === "code" ? "referral code" : priced.source === "client" ? "client perk" : "",
  ].filter(Boolean).join(" + ");
  if (userId) {
    return shell(
      <form onSubmit={joinSubmit}>
        <p className="section-label mb-2">{isClient ? "Client price" : "Your price"}</p>
        <p className="text-4xl font-black">{formatMoney(myPrice, event.currency)}</p>
        {fullPrice > myPrice && (
          <p className="text-sm text-white/40 mt-1">
            <span className="line-through">{formatMoney(fullPrice, event.currency)}</span>
            {" · "}{appliedLabel} applied
          </p>
        )}
        {codeField}
        {goalFields}
        <button disabled={busy} className="btn-gold w-full mt-5 text-sm">
          {busy ? "Joining…" : myPrice === 0 ? "Join Free" : "Reserve My Spot"}
        </button>
        {errorLine}
      </form>,
    );
  }

  /* ── Logged out: quick account ── */
  return shell(
    <form onSubmit={authThenJoin}>
      <p className="section-label mb-1">Step 1 of 2 · Your account</p>
      <div className="flex gap-1 p-1 bg-white/[0.03] rounded-xl my-4">
        {(["signup", "login"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => { setMode(m); setError(""); }}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition ${mode === m ? "bg-[#D4AF37] text-black" : "text-white/50"}`}
          >
            {m === "signup" ? "New here" : "I have an account"}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {mode === "signup" && (
          <>
            <input required placeholder="Full name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="field-premium text-sm" />
            <input required placeholder="WhatsApp number" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="field-premium text-sm" />
          </>
        )}
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="field-premium text-sm" />
        <input required type="password" minLength={mode === "signup" ? 8 : undefined} placeholder={mode === "signup" ? "Create password (8+ characters)" : "Password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="field-premium text-sm" />
      </div>
      {codeField}
      {goalFields}
      <button disabled={busy} className="btn-gold w-full mt-5 text-sm">
        {busy ? "Please wait…" : `Continue — ${formatMoney(priceWithCode(event, false, codePct).price, event.currency)}`}
      </button>
      <p className="text-[11px] text-white/35 mt-3 flex items-center gap-1.5 justify-center">
        <Lock size={11} /> Coaching clients: log in to get your client price.
      </p>
      {errorLine}
    </form>,
  );
}
