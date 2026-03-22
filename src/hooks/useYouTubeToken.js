import { useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

/**
 * useYouTubeToken
 *
 * Returns a `getValidToken(account)` function that:
 *  1. Checks if `account.token_expires_at` is still valid (with a 5-min buffer)
 *  2. If valid,  returns the existing access_token immediately (no network call)
 *  3. If expired, calls the youtube-refresh-token edge function to get a new one
 *
 * Usage:
 *   const { getValidToken, refreshError } = useYouTubeToken();
 *   const token = await getValidToken(account);
 *   if (!token) { ... handle error ... }
 */

const REFRESH_BUFFER_MS = 5 * 60 * 1000; // 5 minutes

export const useYouTubeToken = () => {
    const [refreshError, setRefreshError] = useState(null);
    const [reconnectRequired, setReconnectRequired] = useState(false);

    /**
     * Returns a valid access_token for the given account row.
     * Returns null if the token cannot be refreshed (user must reconnect).
     */
    const getValidToken = useCallback(async (account) => {
        setRefreshError(null);
        setReconnectRequired(false);

        if (!account?.id) {
            setRefreshError('No account provided.');
            return null;
        }

        const expiresAt = account.token_expires_at ?? 0;
        const now = Date.now();

        // Token still valid — return it immediately without any network call
        if (expiresAt > now + REFRESH_BUFFER_MS) {
            return account.access_token;
        }

        // Token expired — call the edge function to refresh it
        try {
            const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
            const anonKey     = import.meta.env.VITE_SUPABASE_ANON_KEY;

            const { data: { session } } = await supabase.auth.getSession();
            const authHeader = session?.access_token
                ? `Bearer ${session.access_token}`
                : '';

            const res = await fetch(
                `${supabaseUrl}/functions/v1/youtube-refresh-token`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type':  'application/json',
                        'Authorization': authHeader,
                        'apikey':        anonKey ?? '',
                    },
                    body: JSON.stringify({ account_id: account.id }),
                }
            );

            const data = await res.json();

            if (!res.ok || data.error) {
                if (data.code === 'RECONNECT_REQUIRED') {
                    setReconnectRequired(true);
                    setRefreshError(data.error ?? 'YouTube authorization expired. Please reconnect.');
                    return null;
                }
                setRefreshError(data.error ?? 'Failed to refresh YouTube token.');
                return null;
            }

            return data.access_token;

        } catch (err) {
            console.error('[useYouTubeToken] Refresh error:', err);
            setRefreshError('Network error while refreshing YouTube token.');
            return null;
        }
    }, []);

    return { getValidToken, refreshError, reconnectRequired };
};
