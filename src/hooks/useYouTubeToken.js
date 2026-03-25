/**
 * useYouTubeToken — Enhanced Hook
 *
 * Thin React wrapper around the tokenManager service.
 * Provides React-friendly state (refreshError, reconnectRequired)
 * alongside the core token functions.
 *
 * Usage in components:
 *   const { getValidToken, refreshError, reconnectRequired } = useYouTubeToken();
 *   const token = await getValidToken(accountRow);
 *   if (!token) { ... handle reconnect ... }
 */
import { useState, useCallback } from 'react';
import {
    getValidAccessToken,
    refreshAccessToken as coreRefresh,
    deductUploadCredit,
    checkUploadLimit,
} from '../services/tokenManager';

export const useYouTubeToken = () => {
    const [refreshError,       setRefreshError]       = useState(null);
    const [reconnectRequired,  setReconnectRequired]  = useState(false);
    const [isRefreshing,       setIsRefreshing]       = useState(false);

    /**
     * getValidToken(account)
     *
     * Returns a valid access_token for the account row.
     * Sets refreshError / reconnectRequired state on failure.
     * Returns null if the token cannot be obtained.
     */
    const getValidToken = useCallback(async (account) => {
        setRefreshError(null);
        setReconnectRequired(false);
        setIsRefreshing(false);

        if (!account?.id) {
            setRefreshError('No account selected.');
            return null;
        }

        const REFRESH_BUFFER_MS = 5 * 60 * 1000;
        const expiresAt = account.token_expires_at ?? 0;
        const now = Date.now();

        // Fast path — no refresh needed
        if (expiresAt > now + REFRESH_BUFFER_MS) {
            return account.access_token;
        }

        // Refresh needed
        setIsRefreshing(true);

        try {
            const result = await coreRefresh(account.id, account.platform ?? 'youtube');

            if (!result || result.error) {
                if (result?.code === 'RECONNECT_REQUIRED') {
                    setReconnectRequired(true);
                    setRefreshError(
                        result.error ?? 'Your YouTube authorization has expired. Please reconnect your channel.'
                    );
                } else {
                    setRefreshError(result?.error ?? 'Failed to refresh YouTube token. Please try again.');
                }
                return null;
            }

            return result.access_token;
        } catch (err) {
            console.error('[useYouTubeToken] Unexpected error:', err);
            setRefreshError('A network error occurred while refreshing your YouTube token.');
            return null;
        } finally {
            setIsRefreshing(false);
        }
    }, []);

    return {
        getValidToken,
        refreshError,
        reconnectRequired,
        isRefreshing,
        // Re-export core functions so components can use them directly
        deductUploadCredit,
        checkUploadLimit,
    };
};
