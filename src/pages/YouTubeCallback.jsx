import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';

/**
 * YouTubeCallback — /youtube-callback
 *
 * Handles the Google OAuth redirect after the user grants YouTube access.
 * Sends the authorization code to the youtube-oauth edge function, which
 * does the token exchange server-side (client secret never touches the browser).
 *
 * StrictMode safety strategy:
 *  - Module-level `_processing` flag: survives React's double-mount AND HMR cycles.
 *  - `isMounted` is a useRef so cleanup can't silently kill async navigation.
 *  - Navigation in `finally` is UNCONDITIONAL — this page's only job is to redirect.
 *  - The auth code is moved from the URL to localStorage on the very first render,
 *    so it survives StrictMode's unmount/remount cycle.
 */

const STORAGE_CODE_KEY  = 'yt_oauth_code';
const STORAGE_STATE_KEY = 'yt_oauth_state';

// ── Module-level guard ────────────────────────────────────────────────────────
// Unlike useRef, this is NOT reset by React StrictMode's double-mount,
// component re-renders, or Vite HMR hot-reloads of the module.
// It IS reset on hard browser refresh (new page load) — intentional.
let _processingOAuth = false;

const YouTubeCallback = () => {
    const navigate       = useNavigate();
    const { showToast }  = useToast();

    const [status, setStatus]   = useState('Connecting your YouTube account…');
    const [isError, setIsError] = useState(false);

    // Ref so cleanup never silently sets this to false while async work is running
    const isMounted = useRef(true);

    useEffect(() => {
        isMounted.current = true;

        // ── Step 1: Grab code from URL synchronously on every mount ──────────
        // Both the 1st and 2nd StrictMode mount run this block.
        // The 1st mount writes the code to localStorage and strips the URL.
        // The 2nd mount finds urlCode = '' (URL already stripped) — no-op.
        const params   = new URLSearchParams(window.location.search);
        const urlCode  = params.get('code');
        const urlState = params.get('state');    // user_id passed through redirect
        const urlError = params.get('error');

        if (urlCode) {
            localStorage.setItem(STORAGE_CODE_KEY,  urlCode);
            if (urlState) localStorage.setItem(STORAGE_STATE_KEY, urlState);
            // Strip the code from the URL bar — prevents re-use on F5 refresh
            window.history.replaceState({}, '', window.location.pathname);
        }

        // ── Step 2: Module-level guard ────────────────────────────────────────
        // This is the definitive "run once" guard. It is NOT reset by:
        //   • React StrictMode double-mount
        //   • Re-renders
        //   • useRef cleanup callbacks
        // It IS reset on hard browser refresh (entire module re-evaluates).
        if (_processingOAuth) {
            console.log('[YouTubeCallback] Already processing — skipping duplicate effect.');
            return;
        }
        _processingOAuth = true;

        const processOAuth = async () => {
            try {
                // ── Step 3: Validate inputs ───────────────────────────────────
                const code  = localStorage.getItem(STORAGE_CODE_KEY);
                const state = localStorage.getItem(STORAGE_STATE_KEY);

                if (urlError) {
                    throw new Error(
                        urlError === 'access_denied'
                            ? 'You denied YouTube access. Please try again and click "Allow".'
                            : `Google OAuth error: ${urlError}`
                    );
                }

                if (!code) {
                    throw new Error(
                        'Authorization code was not received or has already been used. ' +
                        'Please go back and try connecting again.'
                    );
                }

                // ── Step 4: Get a FRESH Supabase session ──────────────────────
                //
                // After the Google OAuth redirect the entire page reloads. Supabase
                // reads the cached JWT from localStorage. If the user spent time on
                // the Google consent screen and the JWT expired (they last 1 hour),
                // getSession() returns the stale token and the gateway returns 401
                // *before our edge function code even runs*.
                //
                // refreshSession() hits Supabase's /token endpoint with the stored
                // refresh_token and returns a brand-new access_token.
                //
                // IMPORTANT: Do NOT fall back to getSession() if refreshSession() fails.
                // getSession() reads from the localStorage cache — the same stale token
                // that caused the 401. Using it as a fallback just repeats the problem.
                if (isMounted.current) setStatus('Verifying your session…');
                console.log('[YouTubeCallback] Refreshing Supabase session…');

                const { data: refreshData, error: refreshError } =
                    await supabase.auth.refreshSession();

                // Hard-fail on refresh error — do NOT fall back to getSession()
                if (refreshError || !refreshData?.session) {
                    console.error('[YouTubeCallback] refreshSession() failed:',
                        refreshError?.message ?? 'no session returned');
                    throw new Error(
                        'Your session could not be verified. Please log in again, then reconnect YouTube.'
                    );
                }

                // Use ONLY the freshly-issued session — never the stale cached one
                const currentSession = refreshData.session;

                const userId = state || currentSession?.user?.id || null;

                if (!userId) {
                    throw new Error(
                        'Could not determine your user ID. Please log in and try again.'
                    );
                }

                if (!currentSession?.access_token) {
                    throw new Error(
                        'Your session has expired. Please log in again, then reconnect YouTube.'
                    );
                }

                // Extract token explicitly — never let it be undefined in the fetch header
                const accessToken = currentSession.access_token;

                // Debug: confirm token is present before sending to edge function
                // Remove this log once the OAuth flow is confirmed working in production
                console.log('[YouTubeCallback] TOKEN (first 20 chars):', accessToken?.slice(0, 20) + '…');
                console.log('[YouTubeCallback] TOKEN length:', accessToken?.length);
                console.log('[YouTubeCallback] User ID:', userId);

                // ── Step 5: Call the edge function ────────────────────────────
                // The edge function verifies the JWT, derives user_id from it, and
                // exchanges the code for tokens server-side (secret never in browser).
                if (isMounted.current) setStatus('Exchanging authorization code…');

                const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
                if (!supabaseUrl) throw new Error('VITE_SUPABASE_URL is not set in .env');

                const redirectUri = `${window.location.origin}/youtube-callback`;
                const edgeFnUrl   = `${supabaseUrl}/functions/v1/youtube-oauth`;

                const edgeRes = await fetch(edgeFnUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type':  'application/json',
                        'Authorization': `Bearer ${accessToken}`,
                        'apikey':        import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
                    },
                    body: JSON.stringify({
                        code,
                        user_id:      userId,
                        redirect_uri: redirectUri,
                    }),
                });

                const edgeData = await edgeRes.json();

                if (!edgeRes.ok || edgeData.error) {
                    throw new Error(edgeData.error ?? `Edge function error (${edgeRes.status})`);
                }

                // ── Step 6: Success ───────────────────────────────────────────
                const channelName = edgeData.channel?.name ?? null;
                console.log('[YouTubeCallback] ✅ Connected:', channelName);

                if (isMounted.current) {
                    setStatus('YouTube Connected! Redirecting…');
                    showToast(
                        `YouTube${channelName ? ` — "${channelName}"` : ''} connected successfully!`,
                        'success'
                    );
                }

            } catch (err) {
                console.error('[YouTubeCallback] Error:', err);
                if (isMounted.current) {
                    setIsError(true);
                    setStatus(err.message ?? 'Failed to connect YouTube. Please try again.');
                    showToast(err.message ?? 'Failed to connect YouTube', 'error');
                }
            } finally {
                // Always clean up stored OAuth state — code is single-use
                localStorage.removeItem(STORAGE_CODE_KEY);
                localStorage.removeItem(STORAGE_STATE_KEY);

                // Navigate UNCONDITIONALLY after the delay.
                // This is a redirect-only page — there is no valid reason to stay here.
                // Do NOT gate on isMounted.current: StrictMode cleanup sets it to false
                // while async work is still in flight, which would silently kill navigation
                // and leave the user stuck on /youtube-callback forever.
                setTimeout(() => navigate('/dashboard/accounts'), 2500);
            }
        };

        processOAuth();

        // Cleanup: signal that state updates should be skipped (avoids React warnings),
        // but do NOT stop the async flow or the final navigation.
        return () => { isMounted.current = false; };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <div style={{
            height:         '100vh',
            width:          '100vw',
            display:        'flex',
            alignItems:     'center',
            justifyContent: 'center',
            background:     '#0B0E14',
            flexDirection:  'column',
            gap:            '1.25rem',
            fontFamily:     'Inter, system-ui, sans-serif',
        }}>
            {!isError && (
                <div style={{
                    width:        '40px',
                    height:       '40px',
                    border:       '3px solid rgba(255,255,255,0.08)',
                    borderTop:    '3px solid #FF0000',
                    borderRadius: '50%',
                    animation:    'ytSpin 0.9s linear infinite',
                }} />
            )}
            {isError && <div style={{ fontSize: '2.4rem' }}>⚠️</div>}

            <div style={{
                fontSize:   '0.95rem',
                textAlign:  'center',
                maxWidth:   '380px',
                lineHeight: '1.7',
                padding:    '0 1.5rem',
                color:      isError ? '#EF4444' : '#94A3B8',
            }}>
                {status}
            </div>

            {isError && (
                <button
                    onClick={() => navigate('/dashboard/accounts')}
                    style={{
                        marginTop:    '0.5rem',
                        padding:      '0.55rem 1.4rem',
                        background:   'rgba(255,255,255,0.06)',
                        border:       '1px solid rgba(255,255,255,0.14)',
                        borderRadius: '8px',
                        color:        '#94A3B8',
                        cursor:       'pointer',
                        fontSize:     '0.85rem',
                    }}
                    onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
                    onMouseOut={e  => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                >
                    ← Go back
                </button>
            )}

            <style>{`
                @keyframes ytSpin {
                    0%   { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
};

export default YouTubeCallback;
