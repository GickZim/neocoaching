import type { EventPartner, PartnerStats } from "@/lib/events/types";

export type PartnerRow = EventPartner & { stats: PartnerStats; account_email: string | null };
export type EventOption = { id: string; slug: string; title: string; status: string };

export async function callPartnersApi(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<{ success: boolean; error?: string; warning?: string | null; partner?: { name: string; code: string } }> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    return await res.json();
  } catch {
    return { success: false, error: "Network problem — please try again." };
  }
}
