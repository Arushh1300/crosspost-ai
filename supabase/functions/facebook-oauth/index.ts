// @ts-nocheck — this file runs on Deno (Supabase Edge Functions), not Node.js.
// deno-lint-ignore-file no-explicit-any
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Helper: always return a JSON response with CORS headers
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

serve(async (req: Request) => {
  // ── CORS preflight ──────────────────────────────────────────────────────────
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // ── Read env vars ───────────────────────────────────────────────────────────
  const FB_APP_ID = Deno.env.get("FACEBOOK_APP_ID") ?? "3472753119557488";
  const FB_APP_SECRET = Deno.env.get("FACEBOOK_APP_SECRET") ?? "";
  const DEFAULT_REDIRECT_URI = Deno.env.get("FACEBOOK_REDIRECT_URI") ??
    "http://localhost:5176/auth/facebook/callback";

  console.log("[facebook-oauth] ====== Function invoked ======");
  console.log("[facebook-oauth] FB_APP_ID:", FB_APP_ID);
  console.log("[facebook-oauth] FB_APP_SECRET set:", FB_APP_SECRET.length > 0);

  // ── Guard: secret must exist ────────────────────────────────────────────────
  if (!FB_APP_SECRET) {
    console.error("[facebook-oauth] FACEBOOK_APP_SECRET is NOT set.");
    return json(
      { error: "Server misconfiguration: FACEBOOK_APP_SECRET not set." },
      500,
    );
  }

  // ── Parse request body ──────────────────────────────────────────────────────
  let code: string | undefined;
  let user_id: string | undefined;
  let redirect_uri: string | undefined;

  try {
    const body = await req.json();
    code = body?.code;
    user_id = body?.user_id;
    redirect_uri = body?.redirect_uri ?? DEFAULT_REDIRECT_URI;
  } catch (e) {
    console.error("[facebook-oauth] Body parse error:", e);
    return json(
      { error: "Invalid JSON body. Expected { code, user_id, redirect_uri }." },
      400,
    );
  }

  console.log("[facebook-oauth] Using REDIRECT_URI:", redirect_uri);
  console.log(
    "[facebook-oauth] code:",
    code ? `${code.slice(0, 10)}…` : "MISSING",
  );
  console.log("[facebook-oauth] user_id:", user_id ?? "MISSING");

  if (!code) return json({ error: "Missing: code" }, 400);
  if (!user_id) return json({ error: "Missing: user_id" }, 400);

  try {
    // ── Step 1: Exchange code for user access token ─────────────────────────
    const tokenUrl =
      `https://graph.facebook.com/v19.0/oauth/access_token` +
      `?client_id=${FB_APP_ID}` +
      `&redirect_uri=${encodeURIComponent(redirect_uri!)}` +
      `&client_secret=${FB_APP_SECRET}` +
      `&code=${encodeURIComponent(code)}`;

    console.log("[facebook-oauth] Step 1 – Exchanging code for token…");
    const tokenRes = await fetch(tokenUrl);
    const tokenData: any = await tokenRes.json();

    console.log("[facebook-oauth] Token HTTP status:", tokenRes.status);
    console.log(
      "[facebook-oauth] Token response:",
      JSON.stringify({
        has_access_token: !!tokenData.access_token,
        token_type: tokenData.token_type ?? null,
        error: tokenData.error ?? null,
      }),
    );

    if (!tokenRes.ok || tokenData.error) {
      const msg = tokenData.error?.message ??
        tokenData.error_description ??
        "Unknown error during token exchange";
      console.error("[facebook-oauth] Token exchange failed:", msg);
      return json({
        error: `Facebook token exchange failed: ${msg}`,
        fb_type: tokenData.error?.type ?? "",
        fb_code: tokenData.error?.code ?? tokenRes.status,
      }, 400);
    }

    const userAccessToken: string = tokenData.access_token;
    if (!userAccessToken) {
      return json({ error: "Facebook returned no access_token." }, 400);
    }

    // ── Step 2: Fetch all Facebook Pages the user manages ──────────────────
    const pagesUrl =
      `https://graph.facebook.com/v19.0/me/accounts` +
      `?fields=id,name,access_token,category` +
      `&access_token=${userAccessToken}`;

    console.log("[facebook-oauth] Step 2 – Fetching Facebook Pages…");
    const pagesRes = await fetch(pagesUrl);
    const pagesData: any = await pagesRes.json();

    console.log("[facebook-oauth] Pages HTTP status:", pagesRes.status);
    console.log(
      "[facebook-oauth] Pages response:",
      JSON.stringify({
        page_count: pagesData.data?.length ?? 0,
        error: pagesData.error ?? null,
      }),
    );

    if (!pagesRes.ok || pagesData.error) {
      const msg = pagesData.error?.message ?? "Failed to fetch Facebook Pages";
      console.error("[facebook-oauth] Pages fetch failed:", msg);
      return json({ error: `Facebook Pages fetch failed: ${msg}` }, 400);
    }

    const pages: Array<{ id: string; name: string; access_token: string; category?: string }> =
      pagesData.data ?? [];

    console.log(`[facebook-oauth] Found ${pages.length} page(s):`, pages.map(p => p.name).join(", "));

    if (pages.length === 0) {
      return json({
        error:
          "No Facebook Pages found on this account. " +
          "Please verify you manage at least one Facebook Page.",
      }, 404);
    }

    // ── Step 3: Init Supabase admin client ──────────────────────────────────
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const connectedAccounts: Array<Record<string, unknown>> = [];
    const warnings: string[] = [];

    // ── Step 4: Process each page ───────────────────────────────────────────
    for (const page of pages) {
      const { id: pageId, name: pageName, access_token: pageAccessToken } = page;
      console.log(`\n[facebook-oauth] ── Page: "${pageName}" (${pageId}) ──`);

      // 4a. Save the Facebook Page itself
      const { data: fbRow, error: fbErr } = await supabaseAdmin
        .from("connected_accounts")
        .upsert(
          {
            user_id,
            platform: "facebook",
            facebook_page_id: pageId,
            account_name: pageName,
            page_access_token: pageAccessToken,
            access_token: pageAccessToken,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,platform,facebook_page_id" },
        )
        .select()
        .single();

      if (fbErr) {
        const msg = `DB upsert failed for FB page "${pageName}": ${fbErr.message}`;
        console.error("[facebook-oauth]", msg);
        warnings.push(msg);
      } else {
        console.log(`[facebook-oauth] Saved Facebook Page: ${pageName}`);
        connectedAccounts.push(fbRow);
      }

      // 4b. Check for linked Instagram Business Account
      const igPageUrl =
        `https://graph.facebook.com/v19.0/${pageId}` +
        `?fields=name,instagram_business_account,connected_instagram_account` +
        `&access_token=${pageAccessToken}`;

      console.log(`[facebook-oauth] Checking Instagram for page ${pageId}…`);
      const igPageRes = await fetch(igPageUrl);
      const igPageData: any = await igPageRes.json();

      console.log(
        `[facebook-oauth] IG page data for ${pageId}:`,
        JSON.stringify(igPageData),
      );

      if (igPageData.error) {
        console.warn(
          `[facebook-oauth] IG check error for page "${pageName}":`,
          igPageData.error.message,
        );
        continue; // skip IG, page was still saved
      }

      const ig = igPageData.instagram_business_account ??
        igPageData.connected_instagram_account ?? null;

      if (!ig?.id) {
        console.log(
          `[facebook-oauth] Page "${pageName}" has no linked Instagram account.`,
        );
        continue; // no IG, page is still saved
      }

      const igId: string = ig.id;
      console.log(`[facebook-oauth] Found Instagram account id: ${igId}`);

      // 4c. Fetch Instagram username
      const igUserUrl =
        `https://graph.facebook.com/v19.0/${igId}` +
        `?fields=id,username,name` +
        `&access_token=${pageAccessToken}`;

      const igUserRes = await fetch(igUserUrl);
      const igUserData: any = await igUserRes.json();
      const igUsername: string | null = igUserData.username ??
        igUserData.name ?? null;

      console.log(
        `[facebook-oauth] Instagram username: @${igUsername ?? "unknown"}`,
      );

      // 4d. Save the Instagram account
      const { data: igRow, error: igErr } = await supabaseAdmin
        .from("connected_accounts")
        .upsert(
          {
            user_id,
            platform: "instagram",
            facebook_page_id: pageId,
            account_name: pageName,
            page_access_token: pageAccessToken,
            instagram_id: igId,
            instagram_username: igUsername,
            access_token: pageAccessToken,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,platform,instagram_id" },
        )
        .select()
        .single();

      if (igErr) {
        const msg = `DB upsert failed for Instagram @${igUsername}: ${igErr.message}`;
        console.error("[facebook-oauth]", msg);
        warnings.push(msg);
      } else {
        console.log(
          `[facebook-oauth] Saved Instagram account: @${igUsername} (${igId})`,
        );
        connectedAccounts.push(igRow);
      }
    }

    // ── Final response ──────────────────────────────────────────────────────
    if (connectedAccounts.length === 0) {
      console.error(
        "[facebook-oauth] No accounts saved. Warnings:",
        warnings,
      );
      return json({
        error: "No accounts could be connected.",
        warnings,
      }, 422);
    }

    console.log(
      `[facebook-oauth] ✓ Done. Connected ${connectedAccounts.length} account(s).`,
    );
    return json({
      success: true,
      connected: connectedAccounts,
      warnings: warnings.length > 0 ? warnings : undefined,
    }, 200);
  } catch (err) {
    console.error("[facebook-oauth] Unhandled exception:", err);
    return json({ error: "Internal server error", details: String(err) }, 500);
  }
});
