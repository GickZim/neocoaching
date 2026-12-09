"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { showToast } from "@/components/ui/toast";
import type { NeoEvent } from "@/lib/events/types";

/** Danger zone: delete an event after typing its exact name. */
export default function DeleteEventSection({
  event,
  participantCount,
}: {
  event: NeoEvent;
  participantCount: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  const matches = typed.trim() === event.title.trim();

  async function remove() {
    if (!matches) return;
    setBusy(true);
    const res = await fetch(`/api/coach/events/${event.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmName: typed }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.success) return showToast(json.error || "Could not delete.", "error");
    showToast("Event deleted.", "success");
    router.replace("/coach/events");
  }

  return (
    <div className="rounded-2xl border border-[#E10600]/30 bg-[#E10600]/[0.04] p-5 sm:p-6">
      <p className="font-bold text-[#ff4d45] flex items-center gap-2">
        <AlertTriangle size={16} /> Danger zone
      </p>

      {!open ? (
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <p className="text-sm text-white/50">
            Permanently delete this event, its participants and their progress. This can&apos;t be undone.
            To just hide it, set Status to Draft instead.
          </p>
          <button
            onClick={() => setOpen(true)}
            className="shrink-0 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border border-[#E10600]/40 text-[#ff4d45] hover:bg-[#E10600]/10"
          >
            <Trash2 size={15} /> Delete event
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-white/65">
            This will permanently delete <strong className="text-white">{event.title}</strong>
            {participantCount > 0 && <> and remove <strong className="text-white">{participantCount}</strong> participant{participantCount === 1 ? "" : "s"}</>}.
            To confirm, type the event name exactly:
          </p>
          <p className="text-sm font-mono text-[#D4AF37] select-all">{event.title}</p>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type the event name"
            autoComplete="off"
            className="field-premium text-sm"
          />
          <div className="flex gap-2">
            <button
              onClick={remove}
              disabled={!matches || busy}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-[#E10600] text-white disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
              Delete permanently
            </button>
            <button
              onClick={() => { setOpen(false); setTyped(""); }}
              className="px-4 py-2.5 rounded-xl text-sm font-bold text-white/60 hover:text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
