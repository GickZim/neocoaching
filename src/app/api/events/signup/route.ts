import { getSupabaseAdmin, jsonError } from "@/lib/supabase-server";

/**
 * POST /api/events/signup
 * Lightweight account for NON-clients who want to join a challenge.
 * Creates the auth user + a profile with role "participant" on the server,
 * so the role can never be chosen from the browser.
 * The browser then signs in with the same email + password.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const whatsapp = typeof body.whatsapp === "string" ? body.whatsapp.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (fullName.length < 2 || fullName.length > 80) return jsonError("Please enter your full name.", 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError("Please enter a valid email.", 400);
    if (whatsapp.length < 7 || whatsapp.length > 20) return jsonError("Please enter your WhatsApp number.", 400);
    if (password.length < 8) return jsonError("Password must be at least 8 characters.", 400);

    const admin = getSupabaseAdmin();

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, whatsapp, role: "participant" },
    });

    if (createError || !created.user) {
      const msg = createError?.message?.toLowerCase() ?? "";
      if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
        return jsonError("You already have an account — please log in instead.", 409);
      }
      console.error("event signup createUser error:", createError);
      return jsonError("Could not create your account.", 500);
    }

    const { error: profileError } = await admin.from("profiles").upsert(
      {
        id: created.user.id,
        full_name: fullName,
        email,
        whatsapp,
        role: "participant", // hardcoded — never from user input
      },
      { onConflict: "id" },
    );

    if (profileError) {
      console.error("event signup profile error:", profileError);
      await admin.auth.admin.deleteUser(created.user.id);
      return jsonError("Could not create your profile.", 500);
    }

    return Response.json({ success: true });
  } catch (err) {
    console.error("event signup error:", err);
    return jsonError("Something went wrong.", 500);
  }
}
