import { BadgeCheck, Clapperboard } from "lucide-react";
import type { PartnerKind } from "@/lib/events/types";

const STYLE: Record<PartnerKind, { label: string; className: string }> = {
  ambassador: { label: "Ambassador", className: "bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/50" },
  creator: { label: "Creator", className: "bg-[#E10600]/15 text-[#ff4d45] border-[#E10600]/50" },
};

/** Small pin shown next to an ambassador's or creator's name on the leaderboard. */
export default function PartnerPill({ kind }: { kind: PartnerKind | null }) {
  if (!kind) return null;
  const { label, className } = STYLE[kind];
  const Icon = kind === "ambassador" ? BadgeCheck : Clapperboard;
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wider align-middle ${className}`}
    >
      <Icon size={9} /> {label}
    </span>
  );
}

/** Border colour for a leaderboard row that belongs to a partner. */
export function partnerRowClass(kind: PartnerKind | null): string {
  if (kind === "ambassador") return "border-l-2 border-l-[#D4AF37]";
  if (kind === "creator") return "border-l-2 border-l-[#E10600]";
  return "";
}
