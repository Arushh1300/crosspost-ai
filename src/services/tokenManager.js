/**
 * tokenManager.js — CrossPost AI
 *
 * Centralised, platform-agnostic token management service.
 *
 * Responsibilities:
 *  • Determine if a stored access_token is valid (with a 5-minute buffer)
 *  • Refresh expired tokens via the Supabase youtube-refresh-token edge function
 *  • Update Supabase with the refreshed token data
 *  • Deduct credits ONLY after a confirmed successful upload
 *
 * Exported functions
 * ──────────────────
 *  getValidAccessToken(account)          → string | null
 *  refreshAccessToken(accountId)         → { access_token, token_expires_at } | null
 *  updateTokensInSupabase(id, payload)   → boolean
 *  deductUploadCredit(userId)            → 'OK' | 'LIMIT_REACHED'
 *
 * Platform extensibility
 * ──────────────────────
 * To add Instagram / LinkedIn:
 *  1. Deploy a new edge function, e.g. `instagram-refresh-token`
 *  2. Add an entry to REFRESH_ENDPOINTS below
 *  3. All other logic (credit, retry) stays unchanged
 */

import { supabase } from '../lib/supabase';

// ── Constants ────────────────────────────────────────────────────────────────

const REFRESH_BUFFER_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Edge-function endpoints per platform.
 * Keyed by the platform value stored in connected_accounts.platform.
 */
const REFRESH_ENDPOINTS = {
    youtube:   'youtube-refresh-token',
    // instagram: 'instagram-refresh-token',   // future
    // linkedin:  'linkedin-refresh-token',    // future
};

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Build the Authorization header from the current Supabase session.
 * Returns an empty string if no session exists.
 */
const getAuthHeader = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token ? `Bearer ${session.access_token}` : '';
};

/**
 * Build the base URL for a Supabase edge function.
 */
const edgeFunctionUrl = (name) =>
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${name}`;

// ── Core Functions ────────────────────────────────────────────────────────────

/**
 * getValidAccessToken(account)
 *
 * Returns a guaranteed-fresh access_token for the supplied account row.
 *
 * Flow:
 *  1. Check token_expires_at — if still valid, return cached token immediately (0 network calls)
 *  2. If expired, call refreshAccessToken() to get a new one from Google via edge function
 *  3. If refresh fails, return null (caller should prompt user to reconnect)
 *
 * @param {Object} account  - Row from connected_accounts (must include id, access_token, token_expires_at)
 * @returns {string|null}   - Fresh access_token, or null on failure
 */
export const getValidAccessToken = async (account) => {
    if (!account?.id) {
        console.error('[tokenManager] getValidAccessToken: no account provided');
        return null;
    }

    const expiresAt = account.token_expires_at ?? 0;
    const now = Date.now();

    // ── Fast path: token is still fresh ──────────────────────────────────────
    if (expiresAt > now + REFRESH_BUFFER_MS) {
        console.log(`[tokenManager] ✅ Token valid for ${Math.round((expiresAt - now) / 1000 / 60)}m — using cached.`);
        return account.access_token;
    }

    // ── Slow path: refresh via edge function ──────────────────────────────────
    console.log('[tokenManager] ⏰ Token expired or expiring soon — refreshing…');
    const refreshed = await refreshAccessToken(account.id, account.platform ?? 'youtube');
    return refreshed?.access_token ?? null;
};

/**
 * refreshAccessToken(accountId, platform?)
 *
 * Calls the appropriate Supabase edge function to refresh the token.
 * The edge function calls Google's OAuth endpoint and persists the new
 * token back into connected_accounts automatically.
 *
 * @param {string} accountId  - UUID of the connected_accounts row
 * @param {string} platform   - Platform key (default: 'youtube')
 * @returns {{ access_token: string, token_expires_at: number, refreshed: boolean } | null}
 */
export const refreshAccessToken = async (accountId, platform = 'youtube') => {
    const endpoint = REFRESH_ENDPOINTS[platform];
    if (!endpoint) {
        console.error(`[tokenManager] No refresh endpoint configured for platform: ${platform}`);
        return null;
    }

    try {
        const authHeader = await getAuthHeader();
        const anonKey    = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

        console.log(`[tokenManager] Calling edge function: ${endpoint}`);

        const res = await fetch(edgeFunctionUrl(endpoint), {
            method:  'POST',
            headers: {
                'Content-Type':  'application/json',
                'Authorization': authHeader,
                'apikey':        anonKey,
            },
            body: JSON.stringify({ account_id: accountId }),
        });

        const data = await res.json();

        if (!res.ok || data.error) {
            const code = data.code ?? 'UNKNOWN';
            const msg  = data.error ?? 'Token refresh failed';

            if (code === 'RECONNECT_REQUIRED') {
                console.warn(`[tokenManager] 🔴 RECONNECT_REQUIRED — ${msg}`);
                return { error: msg, code: 'RECONNECT_REQUIRED' };
            }

            console.error(`[tokenManager] ❌ Refresh failed (${code}):`, msg);
            return null;
        }

        console.log('[tokenManager] ✅ Token refreshed successfully.');
        return {
            access_token:     data.access_token,
            token_expires_at: data.token_expires_at,
            refreshed:        data.refreshed ?? true,
        };

    } catch (err) {
        console.error('[tokenManager] Network error during token refresh:', err);
        return null;
    }
};

/**
 * updateTokensInSupabase(accountId, payload)
 *
 * Manually updates the connected_accounts row with new token data.
 * This function is a convenience wrapper — in normal flow, the edge
 * function updates Supabase directly. Call this only if you need to
 * update from the frontend (e.g. after a successful direct refresh).
 *
 * @param {string} accountId  - UUID of the connected_accounts row
 * @param {Object} payload    - Fields to update: { access_token, refresh_token?, token_expires_at }
 * @returns {boolean}         - true on success, false on error
 */
export const updateTokensInSupabase = async (accountId, payload) => {
    if (!accountId || !payload) {
        console.error('[tokenManager] updateTokensInSupabase: missing accountId or payload');
        return false;
    }

    try {
        const { error } = await supabase
            .from('connected_accounts')
            .update({
                ...payload,
                updated_at: new Date().toISOString(),
            })
            .eq('id', accountId);

        if (error) {
            console.error('[tokenManager] Failed to update tokens in Supabase:', error);
            return false;
        }

        console.log('[tokenManager] ✅ Tokens updated in Supabase.');
        return true;

    } catch (err) {
        console.error('[tokenManager] Unexpected error in updateTokensInSupabase:', err);
        return false;
    }
};

/**
 * deductUploadCredit(userId)
 *
 * Calls the PostgreSQL RPC `increment_upload_count`.
 * MUST be called ONLY after a confirmed successful upload.
 * Never call this before or during the upload — only on success.
 *
 * The RPC uses a row-level lock to prevent concurrent double-counting,
 * so this is safe to call from multiple sessions simultaneously.
 *
 * @param {string} userId  - Supabase auth user UUID
 * @returns {'OK' | 'LIMIT_REACHED'}
 * @throws {Error} on network or DB error
 */
export const deductUploadCredit = async (userId) => {
    if (!userId) throw new Error('[tokenManager] deductUploadCredit: userId is required');

    const { data, error } = await supabase.rpc('increment_upload_count', {
        p_user_id: userId,
    });

    if (error) {
        console.error('[tokenManager] Credit deduction RPC error:', error);
        throw new Error('Failed to record upload credit. Please contact support.');
    }

    console.log(`[tokenManager] Credit deduction result: ${data}`);
    return data; // 'OK' or 'LIMIT_REACHED'
};

/**
 * checkUploadLimit(userId)
 *
 * Non-destructive check — reads current usage without incrementing.
 * Use this to gate the UI before the upload begins.
 *
 * @param {string} userId
 * @returns {{ uploadsUsed: number, uploadsLimit: number, isLimitReached: boolean }}
 */
export const checkUploadLimit = async (userId) => {
    if (!userId) return { uploadsUsed: 0, uploadsLimit: 10, isLimitReached: false };

    const { data, error } = await supabase
        .from('profiles')
        .select('uploads_used, uploads_limit')
        .eq('id', userId)
        .maybeSingle();

    if (error || !data) {
        console.warn('[tokenManager] Could not fetch upload limits:', error);
        return { uploadsUsed: 0, uploadsLimit: 10, isLimitReached: false };
    }

    const uploadsUsed  = data.uploads_used  ?? 0;
    const uploadsLimit = data.uploads_limit ?? 10;
    return {
        uploadsUsed,
        uploadsLimit,
        isLimitReached: uploadsUsed >= uploadsLimit,
    };
};
