/**
 * Server-only Supabase helpers for Route Handlers.
 *
 * - getSupabaseAdmin(): service-role client (bypasses RLS). NEVER import this
 *   into a "use client" file.
 * - getAuthUser(): reads the logged-in user from the auth cookies written by
 *   the browser client in src/lib/supabase.ts.
 */

import { createClient, type User } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

/** Anonymous server client — respects RLS. For public server-rendered pages. */
export function getSupabasePublic() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

export async function getAuthUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {},
      },
    },
  );
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
}

export type ProfileLite = {
  id: string;
  role: string | null;
  full_name: string | null;
  email: string | null;
  access_expires_at: string | null;
};

export async function getProfile(userId: string): Promise<ProfileLite | null> {
  const { data } = await getSupabaseAdmin()
    .from("profiles")
    .select("id, role, full_name, email, access_expires_at")
    .eq("id", userId)
    .maybeSingle();
  return (data as ProfileLite | null) ?? null;
}

/** An active coaching client = role "client" whose access hasn't expired. */
export function isActiveClient(profile: ProfileLite | null): boolean {
  if (!profile || profile.role !== "client") return false;
  if (!profile.access_expires_at) return true;
  return new Date(profile.access_expires_at) > new Date();
}

export function jsonError(message: string, status: number) {
  return Response.json({ success: false, error: message }, { status });
}

/** Guard for coach-only route handlers. Returns the error Response to send, or null if OK. */
export async function coachGuard(): Promise<Response | null> {
  const user = await getAuthUser();
  if (!user) return jsonError("Unauthorized", 401);
  const profile = await getProfile(user.id);
  if (profile?.role !== "coach") return jsonError("Forbidden — coach access required", 403);
  return null;
}
