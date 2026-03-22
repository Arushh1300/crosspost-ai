// deno-lint-ignore-file no-explicit-any
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/**
 * youtube-refresh-token
 *
 * Checks whether the access token for a given connected_accounts row is
 * expired (or nearly expired) and refreshes it using the stored refresh_token.
 *
 * Called by the frontend before any YouTube API operation.
 *
 * Request body: { account_id: string }   — the connected_accounts.id UUID
 * Response:     { access_token: string, token_expires_at: number }
 *               or { error: string }
 */

const corsHeaders = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// Refresh the token if it expires within this many ms (5-minute buffer)
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const GOOGLE_CLIENT_ID       = Deno.env.get("GOOGLE_CLIENT_ID")       ?? "";
  const GOOGLE_CLIENT_SECRET   = Deno.env.get("GOOGLE_CLIENT_SECRET")   ?? "";
  const SUPABASE_URL           = Deno.env.get("SUPABASE_URL")           ?? "";
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    return json({ error: "Server misconfiguration: Google credentials missing." }, 500);
  }

  // ── Parse body ─────────────────────────────────────────────────────────────
  let account_id: string | undefined;
  try {
    const body  = await req.json();
    account_id  = body?.account_id;
  } catch {
    return json({ error: "Invalid JSON body. Expected { account_id }." }, 400);
  }
  if (!account_id) return json({ error: "Missing: account_id" }, 400);

  const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    // ── Fetch the account row ─────────────────────────────────────────────────
    const { data: account, error: fetchErr } = await supabaseAdmin
      .from("connected_accounts")
      .select("id, access_token, refresh_token, token_expires_at")
      .eq("id", account_id)
      .single();

    if (fetchErr || !account) {
      return json({ error: "Account not found." }, 404);
    }

    const expiresAt: number = account.token_expires_at ?? 0;
    const now = Date.now();

    // ── Token still valid — return it immediately ─────────────────────────────
    if (expiresAt > now + REFRESH_BUFFER_MS) {
      console.log("[youtube-refresh-token] Token still valid, returning existing.");
      return json({
        access_token:     account.access_token,
        token_expires_at: expiresAt,
        refreshed:        false,
      });
    }

    // ── Token expired or about to expire — refresh it ─────────────────────────
    if (!account.refresh_token) {
      return json({
        error:   "Token expired and no refresh_token stored. The user must reconnect their YouTube channel.",
        code:    "RECONNECT_REQUIRED",
      }, 401);
    }

    console.log("[youtube-refresh-token] Token expired — refreshing…");

    const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id:     GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        refresh_token: account.refresh_token,
        grant_type:    "refresh_token",
      }).toString(),
    });

    const refreshData: any = await refreshRes.json();

    if (!refreshRes.ok || refreshData.error) {
      const msg = refreshData.error_description ?? refreshData.error ?? "Token refresh failed";
      console.error("[youtube-refresh-token] Refresh failed:", msg);

      // If the refresh token itself is revoked, tell the frontend to reconnect
      if (refreshData.error === "invalid_grant") {
        return json({
          error: "YouTube authorization was revoked. Please reconnect your channel.",
          code:  "RECONNECT_REQUIRED",
        }, 401);
      }
      return json({ error: `Token refresh failed: ${msg}` }, 400);
    }

    const newAccessToken:  string = refreshData.access_token;
    const newExpiresIn:    number = refreshData.expires_in ?? 3600;
    const newExpiresAt:    number = now + newExpiresIn * 1000;
    // Google may or may not return a new refresh_token — keep the old one if not returned
    const newRefreshToken: string | null = refreshData.refresh_token ?? null;

    // ── Persist updated tokens ─────────────────────────────────────────────────
    const updatePayload: Record<string, unknown> = {
      access_token:     newAccessToken,
      token_expires_at: newExpiresAt,
      updated_at:       new Date().toISOString(),
    };
    if (newRefreshToken) updatePayload.refresh_token = newRefreshToken;

    const { error: updateErr } = await supabaseAdmin
      .from("connected_accounts")
      .update(updatePayload)
      .eq("id", account_id);

    if (updateErr) {
      console.error("[youtube-refresh-token] Failed to persist refreshed token:", updateErr);
      // Still return the new token — it's usable even if DB write failed
    }

    console.log("[youtube-refresh-token] ✅ Token refreshed successfully.");

    return json({
      access_token:     newAccessToken,
      token_expires_at: newExpiresAt,
      refreshed:        true,
    });

  } catch (err) {
    console.error("[youtube-refresh-token] Unhandled exception:", err);
    return json({ error: "Internal server error", details: String(err) }, 500);
  }
});
