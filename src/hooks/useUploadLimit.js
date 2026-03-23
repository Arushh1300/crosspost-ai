/**
 * useUploadLimit — Beta Usage Limit Hook
 *
 * Responsibilities:
 *   • Fetch the user's uploads_used / uploads_limit from Supabase profiles
 *   • Expose a derived "uploadsLeft" value and "isLimitReached" flag
 *   • Expose `checkAndIncrement()` — calls the secure RPC and either returns
 *     'OK' or 'LIMIT_REACHED' (never lets the frontend skip the check)
 *   • Expose `refresh()` so pages can refetch after a successful upload
 */
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export const useUploadLimit = (userId) => {
    const [uploadsUsed,  setUploadsUsed]  = useState(0);
    const [uploadsLimit, setUploadsLimit] = useState(10);
    const [loading,      setLoading]      = useState(true);

    const fetchLimits = useCallback(async () => {
        if (!userId) { setLoading(false); return; }

        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('uploads_used, uploads_limit')
                .eq('id', userId)
                .maybeSingle();

            if (error) {
                console.error('[useUploadLimit] fetch error:', error);
                return;
            }

            if (data) {
                setUploadsUsed(data.uploads_used  ?? 0);
                setUploadsLimit(data.uploads_limit ?? 10);
            } else {
                // Profile row not found — try to create it via upsert
                await supabase
                    .from('profiles')
                    .upsert({ id: userId, uploads_used: 0, uploads_limit: 10 });
                setUploadsUsed(0);
                setUploadsLimit(10);
            }
        } catch (err) {
            console.error('[useUploadLimit] unexpected error:', err);
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        fetchLimits();
    }, [fetchLimits]);

    /**
     * checkAndIncrement()
     *
     * Calls the secure Postgres function `increment_upload_count` which:
     *   1. Reads uploads_used + uploads_limit inside a row-level lock
     *   2. Returns 'LIMIT_REACHED' if uploads_used >= uploads_limit
     *   3. Otherwise increments and returns 'OK'
     *
     * Returns: 'OK' | 'LIMIT_REACHED' | throws on network/DB error
     */
    const checkAndIncrement = useCallback(async () => {
        if (!userId) throw new Error('User not authenticated');

        const { data, error } = await supabase.rpc('increment_upload_count', {
            p_user_id: userId,
        });

        if (error) {
            console.error('[useUploadLimit] RPC error:', error);
            throw new Error('Failed to check upload limit. Please try again.');
        }

        // Optimistically update UI counter
        if (data === 'OK') {
            setUploadsUsed(prev => prev + 1);
        }

        return data; // 'OK' or 'LIMIT_REACHED'
    }, [userId]);

    const uploadsLeft      = Math.max(0, uploadsLimit - uploadsUsed);
    const isLimitReached   = uploadsUsed >= uploadsLimit;
    const isLastUpload     = uploadsLeft === 1;        // Warn user on last slot
    const percentUsed      = uploadsLimit > 0
        ? Math.min(100, Math.round((uploadsUsed / uploadsLimit) * 100))
        : 100;

    return {
        uploadsUsed,
        uploadsLimit,
        uploadsLeft,
        isLimitReached,
        isLastUpload,
        percentUsed,
        loading,
        refresh: fetchLimits,
        checkAndIncrement,
    };
};
