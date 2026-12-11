"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { showToast } from "@/components/ui/toast";
import type { EventStatus, EventType, NeoEvent } from "@/lib/events/types";
import {
  EVENT_TYPE_LABEL,
  formatMoney,
  priceFor,
  slugify,
} from "@/lib/events/utils";

type FormState = {
  title: string;
  slug: string;
  type: EventType;
  tagline: string;
  description: string;
  cover_image_url: string;
  start_date: string;
  end_date: string;
  location: string;
  capacity: string;
  price_non_client: string;
  client_discount_percent: string;
  early_bird_percent: string;
  early_bird_ends: string;
  early_bird_label: string;
  currency: string;
  payment_instructions: string;
  prizes: string;
  status: EventStatus;
  featured: boolean;
  transformation_enabled: boolean;
  transformation_max_points: string;
};

const DEFAULT_PAYMENT =
  "Ecocash 0790237633 (Wandile Neo Tshuma)\nUse your full name as the reference.";

function toForm(e?: NeoEvent): FormState {
  return {
    title: e?.title ?? "",
    slug: e?.slug ?? "",
    type: e?.type ?? "challenge",
    tagline: e?.tagline ?? "",
    description: e?.description ?? "",
    cover_image_url: e?.cover_image_url ?? "",
    start_date: e?.start_date ?? "",
    end_date: e?.end_date ?? "",
    location: e?.location ?? "",
    capacity: e?.capacity ? String(e.capacity) : "",
    price_non_client: e ? String(e.price_non_client) : "0",
    client_discount_percent: e ? String(e.client_discount_percent) : "100",
    early_bird_percent: e && e.early_bird_percent ? String(e.early_bird_percent) : "",
    early_bird_ends: e?.early_bird_ends ?? "",
    early_bird_label: e?.early_bird_label ?? "",
    currency: e?.currency ?? "USD",
    payment_instructions: e?.payment_instructions ?? DEFAULT_PAYMENT,
    prizes: e?.prizes ?? "",
    status: e?.status ?? "draft",
    featured: e?.featured ?? false,
    transformation_enabled: e?.transformation_enabled ?? false,
    transformation_max_points: String(e?.transformation_max_points ?? 500),
  };
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-white/50 mb-1.5 block">
        {label}
      </label>
      {children}
      {hint && <p className="text-[11px] text-white/30 mt-1">{hint}</p>}
    </div>
  );
}

export default function EventForm({ event }: { event?: NeoEvent }) {
  const router = useRouter();
  const [f, setF] = useState<FormState>(toForm(event));
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setF((p) => ({ ...p, [k]: v }));

  const preview = {
    price_non_client: Number(f.price_non_client) || 0,
    client_discount_percent: Number(f.client_discount_percent) || 0,
    early_bird_percent: Number(f.early_bird_percent) || 0,
    early_bird_ends: f.early_bird_ends || null,
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.title.trim() || !f.start_date || !f.end_date)
      return showToast("Title and dates are required.", "error");
    if (f.end_date < f.start_date)
      return showToast("End date must be after start date.", "error");
    const discount = Number(f.client_discount_percent);
    if (Number.isNaN(discount) || discount < 0 || discount > 100)
      return showToast("Client discount must be 0–100.", "error");
    const earlyBird = f.early_bird_percent === "" ? 0 : Number(f.early_bird_percent);
    if (!Number.isInteger(earlyBird) || earlyBird < 0 || earlyBird > 100)
      return showToast("Early-bird discount must be a whole number from 0 to 100.", "error");
    if (earlyBird > 0 && f.early_bird_ends && f.early_bird_ends > f.end_date)
      return showToast("Early-bird end date should be before the event ends.", "error");

    setSaving(true);
    const payload = {
      title: f.title.trim(),
      slug: slugify(f.slug || f.title),
      type: f.type,
      tagline: f.tagline.trim() || null,
      description: f.description.trim() || null,
      cover_image_url: f.cover_image_url.trim() || null,
      start_date: f.start_date,
      end_date: f.end_date,
      location: f.location.trim() || null,
      capacity: f.capacity ? Number(f.capacity) : null,
      price_non_client: Number(f.price_non_client) || 0,
      client_discount_percent: discount,
      early_bird_percent: earlyBird,
      early_bird_ends: earlyBird > 0 && f.early_bird_ends ? f.early_bird_ends : null,
      early_bird_label: earlyBird > 0 ? f.early_bird_label.trim().slice(0, 40) || null : null,
      currency: f.currency.trim().toUpperCase() || "USD",
      payment_instructions: f.payment_instructions.trim() || null,
      prizes: f.prizes.trim() || null,
      status: f.status,
      featured: f.featured,
      transformation_enabled: f.transformation_enabled,
      transformation_max_points: Math.max(0, Math.min(5000, Math.round(Number(f.transformation_max_points) || 0))),
    };

    // Only one featured event drives the homepage popup.
    if (payload.featured) {
      await supabase
        .from("events")
        .update({ featured: false })
        .eq("featured", true)
        .neq("slug", payload.slug);
    }

    const { data, error } = event
      ? await supabase
          .from("events")
          .update(payload)
          .eq("id", event.id)
          .select()
          .single()
      : await supabase.from("events").insert(payload).select().single();

    setSaving(false);
    if (error || !data) {
      const msg =
        error?.code === "23505"
          ? "That URL slug is already used — change it."
          : error?.message;
      return showToast(msg || "Could not save event.", "error");
    }
    showToast(event ? "Event updated ✅" : "Event created 🎉", "success");
    if (!event) router.replace(`/coach/events/${data.id}`);
    else router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="bg-[#0a0a0a] border border-white/6 rounded-2xl p-5 sm:p-6 grid sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <Field label="Event title *">
            <input
              value={f.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="21-Day Shred Challenge"
              className="field-premium text-sm"
            />
          </Field>
        </div>
        <Field
          label="URL slug"
          hint={`neocoaching.online/events/${slugify(f.slug || f.title) || "…"}`}
        >
          <input
            value={f.slug}
            onChange={(e) => set("slug", e.target.value)}
            placeholder="auto from title"
            className="field-premium text-sm"
          />
        </Field>
        <Field label="Type">
          <select
            value={f.type}
            onChange={(e) => set("type", e.target.value as EventType)}
            className="field-premium text-sm"
          >
            {(Object.keys(EVENT_TYPE_LABEL) as EventType[]).map((t) => (
              <option key={t} value={t}>
                {EVENT_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Field
            label="Tagline"
            hint="One punchy line — shows on cards, the popup and WhatsApp link previews."
          >
            <input
              value={f.tagline}
              onChange={(e) => set("tagline", e.target.value)}
              placeholder="21 days. Daily workouts. One leaderboard."
              className="field-premium text-sm"
            />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Description">
            <textarea
              value={f.description}
              onChange={(e) => set("description", e.target.value)}
              className="field-premium text-sm h-32 resize-y"
              placeholder="What's included, who it's for, what they'll achieve…"
            />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field
            label="Cover image URL"
            hint="Paste a public image link (e.g. from your Supabase storage)."
          >
            <input
              value={f.cover_image_url}
              onChange={(e) => set("cover_image_url", e.target.value)}
              className="field-premium text-sm"
            />
          </Field>
        </div>
        <Field label="Start date *">
          <input
            type="date"
            value={f.start_date}
            onChange={(e) => set("start_date", e.target.value)}
            className="field-premium text-sm"
          />
        </Field>
        <Field label="End date *">
          <input
            type="date"
            value={f.end_date}
            onChange={(e) => set("end_date", e.target.value)}
            className="field-premium text-sm"
          />
        </Field>
        <Field
          label="Location"
          hint="For run clubs / in-person events. Leave blank for online."
        >
          <input
            value={f.location}
            onChange={(e) => set("location", e.target.value)}
            placeholder="Hillside Dams, Bulawayo"
            className="field-premium text-sm"
          />
        </Field>
        <Field
          label="Capacity"
          hint="Blank = unlimited. Limited spots sell faster."
        >
          <input
            type="number"
            min={1}
            value={f.capacity}
            onChange={(e) => set("capacity", e.target.value)}
            className="field-premium text-sm"
          />
        </Field>
      </div>

      {/* Pricing */}
      <div className="bg-[#0a0a0a] border border-[#D4AF37]/15 rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="font-bold">Pricing</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <Field label="Non-client price">
            <input
              type="number"
              min={0}
              step="0.01"
              value={f.price_non_client}
              onChange={(e) => set("price_non_client", e.target.value)}
              className="field-premium text-sm"
            />
          </Field>
          <Field
            label="Client discount %"
            hint="100 = free for clients, 50 = half price"
          >
            <input
              type="number"
              min={0}
              max={100}
              value={f.client_discount_percent}
              onChange={(e) => set("client_discount_percent", e.target.value)}
              className="field-premium text-sm"
            />
          </Field>
          <Field label="Currency">
            <input
              value={f.currency}
              onChange={(e) => set("currency", e.target.value)}
              className="field-premium text-sm"
            />
          </Field>
        </div>
        <div className="rounded-xl border border-[#D4AF37]/20 bg-[#D4AF37]/[0.03] p-4 space-y-3">
          <p className="text-sm font-bold text-[#D4AF37]">Early-bird offer <span className="text-white/40 font-normal">— discount for everyone</span></p>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Early-bird discount %" hint="Leave empty for no offer">
              <input
                type="number"
                min={0}
                max={100}
                value={f.early_bird_percent}
                onChange={(e) => set("early_bird_percent", e.target.value)}
                placeholder="e.g. 20"
                className="field-premium text-sm"
              />
            </Field>
            <Field label="Last day of offer" hint="Empty = until you switch it off">
              <input
                type="date"
                value={f.early_bird_ends}
                onChange={(e) => set("early_bird_ends", e.target.value)}
                className="field-premium text-sm"
              />
            </Field>
            <Field label="Label" hint='Shown on the page, e.g. "Early bird"'>
              <input
                value={f.early_bird_label}
                onChange={(e) => set("early_bird_label", e.target.value)}
                placeholder="Early bird"
                maxLength={40}
                className="field-premium text-sm"
              />
            </Field>
          </div>
          <p className="text-xs text-white/40">
            Order: base price → early-bird discount → then the client discount is taken off the already-discounted price.
          </p>
        </div>
        <p className="text-sm text-white/60">
          Non-clients pay{" "}
          <span className="text-white font-bold">
            {formatMoney(priceFor(preview, false), f.currency || "USD")}
          </span>{" "}
          · Clients pay{" "}
          <span className="text-[#D4AF37] font-bold">
            {formatMoney(priceFor(preview, true), f.currency || "USD")}
          </span>
        </p>
        <Field
          label="Payment instructions"
          hint="Shown to people after they reserve a paid spot."
        >
          <textarea
            value={f.payment_instructions}
            onChange={(e) => set("payment_instructions", e.target.value)}
            className="field-premium text-sm h-24 resize-y"
          />
        </Field>
        <Field
          label="Prizes"
          hint="Sponsor prizes = free marketing for them, free prizes for you."
        >
          <textarea
            value={f.prizes}
            onChange={(e) => set("prizes", e.target.value)}
            placeholder={"🥇 1 month free coaching\n🥈 Supplement pack from …"}
            className="field-premium text-sm h-24 resize-y"
          />
        </Field>
      </div>

      {/* Transformation scoring */}
      <div className="bg-[#0a0a0a] border border-white/6 rounded-2xl p-5 sm:p-6 space-y-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={f.transformation_enabled}
            onChange={(e) => set("transformation_enabled", e.target.checked)}
            className="w-4 h-4 mt-0.5 accent-[#D4AF37]"
          />
          <span>
            <span className="font-bold block">Transformation scoring</span>
            <span className="text-xs text-white/40">
              Participants pick a goal (lose fat / build muscle / recomp) and starting weight when they join.
              Points update after every check-in, scored as % of a healthy goal. Recommended for 8+ week
              challenges. Short challenges mostly measure water weight.
            </span>
          </span>
        </label>
        {f.transformation_enabled && (
          <Field
            label="Max transformation points"
            hint="Points for reaching 100% of a healthy goal. ~20% of what a very consistent person earns works well (90 days ≈ 500)."
          >
            <input
              type="number"
              min={0}
              max={5000}
              value={f.transformation_max_points}
              onChange={(e) => set("transformation_max_points", e.target.value)}
              className="field-premium text-sm"
            />
          </Field>
        )}
      </div>

      {/* Publishing */}
      <div className="bg-[#0a0a0a] border border-white/6 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <Field label="Status">
          <select
            value={f.status}
            onChange={(e) => set("status", e.target.value as EventStatus)}
            className="field-premium text-sm"
          >
            <option value="draft">Draft (hidden)</option>
            <option value="published">Published (live on site)</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </Field>
        <label className="flex items-center gap-3 text-sm text-white/70 sm:mt-5">
          <input
            type="checkbox"
            checked={f.featured}
            onChange={(e) => set("featured", e.target.checked)}
            className="w-4 h-4 accent-[#D4AF37]"
          />
          Feature in homepage popup
        </label>
        <button
          disabled={saving}
          className="btn-gold text-sm sm:ml-auto flex items-center justify-center gap-2"
        >
          {saving ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <Save size={15} />
          )}
          {event ? "Save Changes" : "Create Event"}
        </button>
      </div>
    </form>
  );
}
