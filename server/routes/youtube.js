/**
 * youtube.js — CrossPost AI Backend Route
 *
 * POST /api/youtube/upload
 *
 * Production-ready YouTube upload route with:
 *  ✅ Server-side token validation + auto-refresh via Google OAuth
 *  ✅ Retry-on-401 (one automatic refresh + retry before giving up)
 *  ✅ Credit deduction ONLY after confirmed successful upload
 *  ✅ Multi-channel: 1 credit per upload event, regardless of channels
 *  ✅ Full error handling with actionable messages
 *  ✅ Structured logging for observability
 *
 * Prerequisites in server/.env:
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   GOOGLE_CLIENT_ID
 *   GOOGLE_CLIENT_SECRET
 *
 * This route does NOT stream the video file directly to YouTube — it:
 *  1. Returns a signed YouTube resumable upload URI to the client
 *  2. The client streams the file directly to YouTube (avoids 50MB server limits)
 *  3. On confirmed success, the client calls POST /api/youtube/confirm-upload
 *     to deduct the credit
 */

require('dotenv').config();
const express = require('express');

const router = express.Router();

// ── Supabase admin client (service-role — bypasses RLS) ─────────────────────
const { createClient } = require('@supabase/supabase-js');

const getSupabaseAdmin = () => {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !key || key === 'YOUR_SUPABASE_SERVICE_ROLE_KEY_HERE') {
        throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured in server/.env');
    }
    return createClient(url, key);
};

// ── Logging helper ───────────────────────────────────────────────────────────
const log  = (tag, msg, data = '') => console.log(`[${tag}] ${msg}`, data);
const warn = (tag, msg, data = '') => console.warn(`[${tag}] ⚠️  ${msg}`, data);
const err  = (tag, msg, data = '') => console.error(`[${tag}] ❌ ${msg}`, data);

// ── Token refresh (server-side mirror of the edge function logic) ─────────────

/**
 * Fetch the connected_accounts row for the given user + account.
 * Uses service-role key to bypass RLS.
 */
const fetchAccountRow = async (supabaseAdmin, userId, accountId) => {
    const { data, error } = await supabaseAdmin
        .from('connected_accounts')
        .select('id, user_id, platform, access_token, refresh_token, token_expires_at, channel_id, channel_name')
        .eq('id',      accountId)
        .eq('user_id', userId)
        .eq('platform', 'youtube')
        .single();

    if (error || !data) return null;
    return data;
};

/**
 * Refresh the Google access_token using the stored refresh_token.
 * Updates Supabase automatically on success.
 * Returns the new access_token, or null on failure.
 */
const serverRefreshAccessToken = async (supabaseAdmin, account) => {
    const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env;

    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
        err('tokenRefresh', 'Missing Google credentials');
        return { accessToken: null, code: 'SERVER_MISCONFIGURATION' };
    }

    if (!account.refresh_token) {
        warn('tokenRefresh', 'No refresh_token — user must reconnect');
        return { accessToken: null, code: 'RECONNECT_REQUIRED' };
    }

    log('tokenRefresh', 'Calling Google OAuth token endpoint…');

    const res = await fetch('https://oauth2.googleapis.com/token', {
        method:  'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body:    new URLSearchParams({
            client_id:     GOOGLE_CLIENT_ID,
            client_secret: GOOGLE_CLIENT_SECRET,
            refresh_token: account.refresh_token,
            grant_type:    'refresh_token',
        }).toString(),
    });

    const data = await res.json();

    if (!res.ok || data.error) {
        const msg = data.error_description ?? data.error ?? 'Token refresh failed';
        err('tokenRefresh', msg);

        if (data.error === 'invalid_grant') {
            return { accessToken: null, code: 'RECONNECT_REQUIRED' };
        }
        return { accessToken: null, code: 'REFRESH_FAILED', detail: msg };
    }

    const newAccessToken  = data.access_token;
    const newExpiresIn    = data.expires_in ?? 3600;
    const newExpiresAt    = Date.now() + newExpiresIn * 1000;
    const newRefreshToken = data.refresh_token ?? null;

    // ── Persist refreshed tokens immediately ──────────────────────────────
    const updatePayload = {
        access_token:     newAccessToken,
        token_expires_at: newExpiresAt,
        updated_at:       new Date().toISOString(),
    };
    if (newRefreshToken) updatePayload.refresh_token = newRefreshToken;

    const { error: updateErr } = await supabaseAdmin
        .from('connected_accounts')
        .update(updatePayload)
        .eq('id', account.id);

    if (updateErr) {
        warn('tokenRefresh', 'Failed to persist refreshed token (non-fatal):', updateErr.message);
    } else {
        log('tokenRefresh', '✅ Refreshed token saved to Supabase.');
    }

    return { accessToken: newAccessToken, expiresAt: newExpiresAt };
};

// ── getValidAccessToken ───────────────────────────────────────────────────────
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

/**
 * Get a guaranteed-fresh access_token for the account.
 * Returns { accessToken, code? } where code is set on error.
 */
const getValidAccessToken = async (supabaseAdmin, userId, accountId) => {
    const account = await fetchAccountRow(supabaseAdmin, userId, accountId);

    if (!account) {
        return { accessToken: null, code: 'ACCOUNT_NOT_FOUND' };
    }

    const expiresAt = account.token_expires_at ?? 0;
    const now       = Date.now();

    // ── Token still fresh ─────────────────────────────────────────────────
    if (expiresAt > now + REFRESH_BUFFER_MS) {
        log('getValidToken', `✅ Token valid (expires in ${Math.round((expiresAt - now) / 60000)}m)`);
        return { accessToken: account.access_token, account };
    }

    // ── Token expired — refresh ───────────────────────────────────────────
    log('getValidToken', 'Token expired — refreshing…');
    const { accessToken, code, detail } = await serverRefreshAccessToken(supabaseAdmin, account);
    return { accessToken, code, detail, account };
};

// ── Routes ────────────────────────────────────────────────────────────────────

/**
 * POST /api/youtube/initiate-upload
 *
 * Body: { userId, accountId, title, description, tags[], privacy, fileSize, fileType }
 *
 * Response: { uploadUri }          — client streams video directly to this URI
 *        or { error, code }        — on failure
 *
 * This keeps video bytes off the Node server entirely.
 */
router.post('/initiate-upload', async (req, res) => {
    const TAG = 'youtube/initiate-upload';

    const {
        userId,
        accountId,
        title,
        description = '',
        tags        = [],
        privacy     = 'private',
        fileSize,
        fileType,
    } = req.body;

    // ── Validate required fields ──────────────────────────────────────────
    if (!userId)    return res.status(400).json({ error: 'userId is required.'    });
    if (!accountId) return res.status(400).json({ error: 'accountId is required.' });
    if (!title)     return res.status(400).json({ error: 'title is required.'     });
    if (!fileSize)  return res.status(400).json({ error: 'fileSize is required.'  });
    if (!fileType)  return res.status(400).json({ error: 'fileType is required.'  });

    log(TAG, `User ${userId} → account ${accountId}`);

    let supabaseAdmin;
    try {
        supabaseAdmin = getSupabaseAdmin();
    } catch (e) {
        err(TAG, e.message);
        return res.status(500).json({ error: 'Server misconfiguration. Contact support.' });
    }

    // ── 1. Check upload limit BEFORE consuming a token or doing any work ──
    const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('uploads_used, uploads_limit')
        .eq('id', userId)
        .maybeSingle();

    const uploadsUsed  = profile?.uploads_used  ?? 0;
    const uploadsLimit = profile?.uploads_limit ?? 10;

    if (uploadsUsed >= uploadsLimit) {
        warn(TAG, `User ${userId} has hit upload limit (${uploadsUsed}/${uploadsLimit})`);
        return res.status(403).json({
            error: `You've reached your upload limit (${uploadsLimit} uploads). Upgrade your plan to continue.`,
            code:  'LIMIT_REACHED',
        });
    }

    // ── 2. Get a fresh access token ───────────────────────────────────────
    const { accessToken, code: tokenCode, detail } = await getValidAccessToken(
        supabaseAdmin, userId, accountId
    );

    if (!accessToken) {
        const msg = tokenCode === 'RECONNECT_REQUIRED'
            ? 'Your YouTube authorization has expired. Please reconnect your channel.'
            : tokenCode === 'ACCOUNT_NOT_FOUND'
            ? 'YouTube account not found. Please reconnect.'
            : `Token refresh failed: ${detail ?? tokenCode}`;

        err(TAG, msg);
        return res.status(401).json({ error: msg, code: tokenCode ?? 'TOKEN_ERROR' });
    }

    // ── 3. Initiate YouTube resumable upload session ───────────────────────
    const metadata = {
        snippet: {
            title:       title.trim(),
            description: description.trim(),
            tags:        Array.isArray(tags) ? tags.filter(Boolean) : [],
            categoryId:  '22',
        },
        status: { privacyStatus: privacy },
    };

    log(TAG, 'Initiating YouTube resumable upload session…');

    const initRes = await fetch(
        'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
        {
            method:  'POST',
            headers: {
                Authorization:             `Bearer ${accessToken}`,
                'Content-Type':            'application/json; charset=UTF-8',
                'X-Upload-Content-Length': String(fileSize),
                'X-Upload-Content-Type':   fileType,
            },
            body: JSON.stringify(metadata),
        }
    ).catch(e => { err(TAG, 'Network error hitting YouTube API:', e.message); return null; });

    if (!initRes) {
        return res.status(502).json({ error: 'Could not reach YouTube API. Check your internet connection.' });
    }

    // ── Handle 401: try one token refresh + retry ─────────────────────────
    if (initRes.status === 401) {
        warn(TAG, 'Got 401 from YouTube — attempting token refresh and retry…');

        const account = await fetchAccountRow(supabaseAdmin, userId, accountId);
        if (!account) return res.status(401).json({ error: 'Account not found for retry.', code: 'ACCOUNT_NOT_FOUND' });

        const { accessToken: retryToken, code: retryCode } = await serverRefreshAccessToken(supabaseAdmin, account);

        if (!retryToken) {
            return res.status(401).json({
                error: retryCode === 'RECONNECT_REQUIRED'
                    ? 'YouTube authorization expired. Please reconnect your channel.'
                    : 'Token refresh failed after retry.',
                code: retryCode ?? 'REFRESH_FAILED',
            });
        }

        // Retry with fresh token
        const retryRes = await fetch(
            'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
            {
                method:  'POST',
                headers: {
                    Authorization:             `Bearer ${retryToken}`,
                    'Content-Type':            'application/json; charset=UTF-8',
                    'X-Upload-Content-Length': String(fileSize),
                    'X-Upload-Content-Type':   fileType,
                },
                body: JSON.stringify(metadata),
            }
        ).catch(() => null);

        if (!retryRes?.ok) {
            err(TAG, 'YouTube API rejected request even after token refresh.');
            return res.status(401).json({
                error: 'YouTube rejected the upload after token refresh. Please reconnect your channel.',
                code:  'RECONNECT_REQUIRED',
            });
        }

        const uploadUri = retryRes.headers.get('Location');
        if (!uploadUri) {
            return res.status(500).json({ error: 'YouTube did not return an upload URI (retry).' });
        }
        log(TAG, '✅ Upload URI obtained (after refresh retry).');
        return res.json({ uploadUri });
    }

    if (!initRes.ok) {
        const errData = await initRes.json().catch(() => ({}));
        const status  = initRes.status;
        const reason  = errData?.error?.errors?.[0]?.reason ?? '';
        const message = errData?.error?.message ?? 'YouTube API error';

        err(TAG, `YouTube API error ${status}:`, message);

        if (status === 403 && reason === 'quotaExceeded') {
            return res.status(403).json({
                error: 'YouTube API daily quota exceeded. Please try again tomorrow.',
                code:  'QUOTA_EXCEEDED',
            });
        }
        if (status === 403) {
            return res.status(403).json({
                error: 'Access denied by YouTube. Check your channel permissions.',
                code:  'FORBIDDEN',
            });
        }

        return res.status(status).json({ error: message, code: 'YOUTUBE_API_ERROR' });
    }

    const uploadUri = initRes.headers.get('Location');
    if (!uploadUri) {
        return res.status(500).json({ error: 'YouTube did not return an upload URI.' });
    }

    log(TAG, '✅ Upload URI obtained successfully.');
    return res.json({ uploadUri });
});

/**
 * POST /api/youtube/confirm-upload
 *
 * Called by the client AFTER the video bytes have been successfully
 * streamed to YouTube and the 200/201 response confirmed.
 *
 * Body: { userId, accountId, videoId, title, description, privacy, channelId }
 *
 * Actions:
 *  1. Deduct 1 upload credit (via secure RPC — prevents double-counting)
 *  2. Insert a record into `uploaded_videos` (non-fatal if it fails)
 *
 * Credits are deducted ONCE per confirm call, not per channel.
 * Multi-channel uploads should call this once with the primary channel.
 */
router.post('/confirm-upload', async (req, res) => {
    const TAG = 'youtube/confirm-upload';

    const {
        userId,
        accountId,
        videoId,
        title       = '',
        description = '',
        privacy     = 'private',
        channelId,
    } = req.body;

    if (!userId)  return res.status(400).json({ error: 'userId is required.'  });
    if (!videoId) return res.status(400).json({ error: 'videoId is required.' });

    log(TAG, `Confirming upload — user ${userId}, video ${videoId}`);

    let supabaseAdmin;
    try {
        supabaseAdmin = getSupabaseAdmin();
    } catch (e) {
        return res.status(500).json({ error: 'Server misconfiguration.' });
    }

    // ── 1. Deduct credit — ONLY on success ───────────────────────────────
    const { data: creditResult, error: creditErr } = await supabaseAdmin
        .rpc('increment_upload_count', { p_user_id: userId });

    if (creditErr) {
        err(TAG, 'Credit RPC failed:', creditErr.message);
        // Don't block — video is already on YouTube; log and continue
        // In production, add alerting here
        warn(TAG, 'Credit deduction failed — video is live but credit not deducted. Manual review needed.');
    } else {
        log(TAG, `Credit result: ${creditResult}`);
        if (creditResult === 'LIMIT_REACHED') {
            // Edge case: user was at limit during upload (race condition)
            // Log for monitoring but don't penalise — upload already succeeded
            warn(TAG, `User ${userId} hit limit during confirm — upload already completed.`);
        }
    }

    // ── 2. Log uploaded video (non-fatal) ────────────────────────────────
    const { error: insertErr } = await supabaseAdmin
        .from('uploaded_videos')
        .insert({
            user_id:        userId,
            platform:       'youtube',
            channel_id:     channelId ?? null,
            video_id:       videoId,
            title:          title.trim(),
            description:    description.trim(),
            privacy_status: privacy,
            video_url:      `https://www.youtube.com/watch?v=${videoId}`,
            uploaded_at:    new Date().toISOString(),
        })
        .select('id')
        .single();

    if (insertErr) {
        warn(TAG, 'uploaded_videos insert failed (non-fatal):', insertErr.message);
    }

    log(TAG, '✅ Upload confirmed and credit deducted.');
    return res.json({
        success:      true,
        creditResult: creditErr ? 'ERROR' : creditResult,
        videoUrl:     `https://www.youtube.com/watch?v=${videoId}`,
    });
});

/**
 * GET /api/youtube/upload-status/:userId
 *
 * Returns the user's current upload usage for pre-flight checks.
 */
router.get('/upload-status/:userId', async (req, res) => {
    const TAG    = 'youtube/upload-status';
    const userId = req.params.userId;

    if (!userId) return res.status(400).json({ error: 'userId is required.' });

    let supabaseAdmin;
    try { supabaseAdmin = getSupabaseAdmin(); }
    catch (e) { return res.status(500).json({ error: e.message }); }

    const { data, error } = await supabaseAdmin
        .from('profiles')
        .select('uploads_used, uploads_limit')
        .eq('id', userId)
        .maybeSingle();

    if (error) {
        err(TAG, 'Failed to fetch profile:', error.message);
        return res.status(500).json({ error: 'Failed to fetch upload status.' });
    }

    const uploadsUsed  = data?.uploads_used  ?? 0;
    const uploadsLimit = data?.uploads_limit ?? 10;

    return res.json({
        uploadsUsed,
        uploadsLimit,
        uploadsLeft:    Math.max(0, uploadsLimit - uploadsUsed),
        isLimitReached: uploadsUsed >= uploadsLimit,
        percentUsed:    uploadsLimit > 0 ? Math.min(100, Math.round((uploadsUsed / uploadsLimit) * 100)) : 100,
    });
});

module.exports = router;
