// deno-lint-ignore-file no-explicit-any
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/**
 * youtube-oauth — Supabase Edge Function
 *
 * Deployed with --no-verify-jwt so the Supabase gateway does NOT block
 * the request before our code runs. We perform auth verification ourselves
 * inside the function using supabaseUser.auth.getUser(), which is more
 * reliable and gives us better error messages than gateway-level rejection.
 *
 * Auth model:
 *  - Caller must send a valid Supabase JWT in Authorization: Bearer <token>
 *  - We verify it with a user-scoped Supabase client (ANON_KEY + auth header)
 *  - user_id is derived from the verified JWT — NEVER trusted from the request body
 *  - DB writes use the service-role key (bypasses RLS)
 */

// ── CORS ─────────────────────────────────────────────────────────────────────
const corsHeaders = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// ── Helper: always-CORS JSON response ────────────────────────────────────────
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// ── Main ─────────────────────────────────────────────────────────────────────
Deno.serve(async (req: Request) => {
  // Preflight — must return 200 immediately
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  // ── 1. Environment variables ─────────────────────────────────────────────
  // SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY are
  // automatically injected by Supabase for all edge functions.
  // GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET must be set via:
  //   supabase secrets set GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=...
  const GOOGLE_CLIENT_ID          = Deno.env.get("GOOGLE_CLIENT_ID")          ?? "";
  const GOOGLE_CLIENT_SECRET      = Deno.env.get("GOOGLE_CLIENT_SECRET")      ?? "";
  const SUPABASE_URL              = Deno.env.get("SUPABASE_URL")              ?? "";
  const SUPABASE_ANON_KEY         = Deno.env.get("SUPABASE_ANON_KEY")         ?? "";
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  // Diagnostic log — helps confirm secrets are set without leaking values
  console.log("[youtube-oauth] ── Invoked ──────────────────────────────────");
  console.log("[youtube-oauth] GOOGLE_CLIENT_ID set:      ", GOOGLE_CLIENT_ID.length > 0);
  console.log("[youtube-oauth] GOOGLE_CLIENT_SECRET set:  ", GOOGLE_CLIENT_SECRET.length > 0);
  console.log("[youtube-oauth] SUPABASE_URL set:          ", SUPABASE_URL.length > 0);
  console.log("[youtube-oauth] SUPABASE_ANON_KEY set:     ", SUPABASE_ANON_KEY.length > 0);
  console.log("[youtube-oauth] SUPABASE_SRK set:          ", SUPABASE_SERVICE_ROLE_KEY.length > 0);

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    console.error("[youtube-oauth] ❌ Missing Google credentials");
    return json({
      error: "Server misconfiguration: GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET not set. " +
             "Run: supabase secrets set GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=...",
    }, 500);
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error("[youtube-oauth] ❌ Missing Supabase env vars");
    return json({
      error: "Server misconfiguration: Supabase env vars missing. " +
             "SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are auto-injected " +
             "by Supabase — if this error persists, redeploy the function.",
    }, 500);
  }

  // ── 2. Read & validate Authorization header ──────────────────────────────
  const authHeader = req.headers.get("Authorization") ?? "";

  // Diagnostic: log header presence without leaking the token value
  console.log("[youtube-oauth] Authorization header present:", authHeader.length > 0);
  console.log("[youtube-oauth] Starts with 'Bearer ':",        authHeader.startsWith("Bearer "));
  console.log("[youtube-oauth] Token length:",                  authHeader.length > 7 ? authHeader.length - 7 : 0);

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    console.error("[youtube-oauth] ❌ Authorization header missing or malformed");
    return json({
      error:  "FUNCTION_401: Authorization header is missing or malformed. " +
              "Expected: 'Authorization: Bearer <supabase_access_token>'",
      code:   "MISSING_AUTH_HEADER",
    }, 401);
  }

  // ── 3. Verify JWT using user-scoped Supabase client ──────────────────────
  // createClient with the caller's token + anon key then calls getUser(),
  // which makes a server-side call to Supabase Auth to validate the token.
  // This is the standard Supabase edge function auth pattern.
  const supabaseUser = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth:    { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global:  { headers: { Authorization: authHeader } },
  });

  const { data: { user }, error: userError } = await supabaseUser.auth.getUser();

  if (userError) {
    console.error("[youtube-oauth] ❌ getUser() error:", userError.message, "| status:", userError.status);
  }

  if (!user) {
    console.error("[youtube-oauth] ❌ No user returned — JWT invalid or session expired");
    return json({
      error:  "FUNCTION_401: JWT verification failed. The session token is invalid or expired. " +
              "Please log in again and retry the YouTube connection.",
      code:   "INVALID_JWT",
      detail: userError?.message ?? "getUser() returned null",
    }, 401);
  }

  const verifiedUserId = user.id;
  console.log("[youtube-oauth] ✅ User verified:", verifiedUserId);

  // ── 4. Parse request body ────────────────────────────────────────────────
  let code: string | undefined;
  let redirect_uri: string | undefined;

  try {
    const body   = await req.json();
    code         = body?.code;
    redirect_uri = body?.redirect_uri;
    // body.user_id is intentionally ignored — verifiedUserId from JWT is authoritative
    console.log("[youtube-oauth] code prefix:", code ? code.slice(0, 10) + "…" : "MISSING");
    console.log("[youtube-oauth] redirect_uri:", redirect_uri ?? "MISSING");
  } catch {
    return json({ error: "Invalid JSON body. Expected { code, redirect_uri }." }, 400);
  }

  if (!code)         return json({ error: "Missing required field: code" }, 400);
  if (!redirect_uri) return json({ error: "Missing required field: redirect_uri" }, 400);

  try {
    // ── 5. Exchange authorization code → access + refresh tokens ─────────
    console.log("[youtube-oauth] Step 1 – Exchanging code for tokens…");

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id:     GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri,
        grant_type:    "authorization_code",
      }).toString(),
    });

    const tokenData: any = await tokenRes.json();
    console.log("[youtube-oauth] Token exchange status:", tokenRes.status,
      "| response keys:", Object.keys(tokenData).join(", "));

    if (!tokenRes.ok || tokenData.error) {
      const msg = tokenData.error_description ?? tokenData.error ?? "Unknown error";
      console.error("[youtube-oauth] ❌ Token exchange failed:", msg);
      return json({ error: `Google token exchange failed: ${msg}` }, 400);
    }

    const accessToken:  string      = tokenData.access_token;
    const refreshToken: string|null = tokenData.refresh_token ?? null;
    const expiresIn:    number      = tokenData.expires_in ?? 3600;

    if (!accessToken) return json({ error: "Google returned no access_token" }, 400);
    console.log("[youtube-oauth] access_token ✅ | refresh_token:", refreshToken ? "✅" : "❌ (not returned)");

    // ── 6. Fetch YouTube channel info ─────────────────────────────────────
    console.log("[youtube-oauth] Step 2 – Fetching YouTube channel info…");

    const channelRes = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    const channelData: any = await channelRes.json();

    console.log("[youtube-oauth] YouTube API status:", channelRes.status,
      "| items:", channelData.items?.length ?? 0);

    if (!channelRes.ok || channelData.error) {
      const msg = channelData.error?.message ?? "Failed to fetch YouTube channel info";
      console.error("[youtube-oauth] ❌ YouTube API error:", msg);
      return json({ error: `YouTube API error: ${msg}` }, 400);
    }

    const channel           = channelData.items?.[0] ?? null;
    const channelId:         string|null = channel?.id ?? null;
    const channelName:       string|null = channel?.snippet?.title ?? null;
    const channelThumbnail:  string|null =
      channel?.snippet?.thumbnails?.medium?.url ??
      channel?.snippet?.thumbnails?.default?.url ??
      null;
    const subscriberCount: string = channel?.statistics?.subscriberCount ?? "0";

    console.log("[youtube-oauth] Channel:", channelName, "|", channelId);

    if (!channelId) {
      return json({ error: "No YouTube channel found for this Google account." }, 404);
    }

    // ── 7. Upsert into connected_accounts (service-role bypasses RLS) ─────
    console.log("[youtube-oauth] Step 3 – Upserting into connected_accounts…");

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const record = {
      user_id:           verifiedUserId,
      platform:          "youtube",
      channel_id:        channelId,
      channel_name:      channelName    ?? "YouTube Channel",
      account_name:      channelName    ?? "YouTube Channel",
      channel_thumbnail: channelThumbnail,
      access_token:      accessToken,
      ...(refreshToken ? { refresh_token: refreshToken } : {}),
      token_expires_at:  Date.now() + expiresIn * 1000,
      updated_at:        new Date().toISOString(),
    };

    const { data: upsertData, error: upsertError } = await supabaseAdmin
      .from("connected_accounts")
      .upsert(record, { onConflict: "user_id,platform,channel_id", ignoreDuplicates: false })
      .select()
      .single();

    if (upsertError) {
      console.error("[youtube-oauth] ❌ DB upsert error:", upsertError);
      return json({ error: `DB upsert failed: ${upsertError.message}` }, 500);
    }

    console.log("[youtube-oauth] ✅ Upsert success, row id:", upsertData?.id);

    return json({
      success: true,
      channel: { id: channelId, name: channelName, thumbnail: channelThumbnail, subscriberCount },
      account: upsertData,
    });

  } catch (err) {
    console.error("[youtube-oauth] ❌ Unhandled exception:", err);
    return json({ error: "Internal server error", details: String(err) }, 500);
  }
});
