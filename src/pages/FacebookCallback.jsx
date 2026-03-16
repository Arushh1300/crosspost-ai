import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';
import { Instagram, Facebook, CheckCircle, XCircle, Loader } from 'lucide-react';

/**
 * FacebookCallback
 * ----------------
 * Handles the OAuth redirect from Facebook at /auth/facebook/callback.
 * Extracts the `code` query param, sends it to the Supabase Edge Function
 * `facebook-oauth`, which exchanges it for tokens and stores the connected
 * Instagram Business Account in the database.
 */
const FacebookCallback = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const ran = useRef(false); // Prevent double-execution in React Strict Mode

    const [phase, setPhase] = useState('processing'); // 'processing' | 'success' | 'error'
    const [statusMessage, setStatusMessage] = useState('Connecting your Instagram account…');
    const [connectedAccounts, setConnectedAccounts] = useState([]);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (ran.current) return;
        ran.current = true;
        processFacebookCallback();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const processFacebookCallback = async () => {
        try {
            // ── 1. Extract OAuth code from URL ────────────────────────────────────
            const searchParams = new URLSearchParams(window.location.search);
            const code = searchParams.get('code');
            const fbError = searchParams.get('error');
            const fbErrorDesc = searchParams.get('error_description');

            // Clean up URL immediately
            window.history.replaceState({}, document.title, window.location.pathname);

            if (fbError) {
                throw new Error(fbErrorDesc
                    ? decodeURIComponent(fbErrorDesc).replace(/\+/g, ' ')
                    : 'Facebook login was cancelled or failed.');
            }

            if (!code) {
                throw new Error('No authorization code received from Facebook. Please try again.');
            }

            setStatusMessage('Exchanging authorization code…');

            // ── 2. Get the current Supabase user ──────────────────────────────────
            const { data: { user }, error: userError } = await supabase.auth.getUser();

            if (userError || !user) {
                // Try reading from the stored pre-oauth session
                const storedSession = localStorage.getItem('pre_oauth_session');
                if (!storedSession) {
                    throw new Error('You must be logged in to connect an account. Please log in and try again.');
                }
                const session = JSON.parse(storedSession);
                if (!session?.user?.id) {
                    throw new Error('Invalid stored session. Please log in and try again.');
                }
                await performConnection(code, session.user.id);
                return;
            }

            await performConnection(code, user.id);
        } catch (err) {
            console.error('[FacebookCallback] Error:', err);
            setPhase('error');
            setError(err.message || 'An unexpected error occurred.');
            showToast(err.message || 'Failed to connect Facebook account', 'error');
            scheduleRedirect();
        } finally {
            localStorage.removeItem('pre_oauth_session');
        }
    };

    const performConnection = async (code, userId) => {
        setStatusMessage('Fetching your Facebook Pages…');

        // Try to get a valid session — restore from pre_oauth_session if needed
        let sessionToken = null;
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.access_token) {
                sessionToken = session.access_token;
            } else {
                // Try restoring from stored session
                const stored = localStorage.getItem('pre_oauth_session');
                if (stored) {
                    const parsed = JSON.parse(stored);
                    if (parsed?.access_token && parsed?.refresh_token) {
                        const { data: restored } = await supabase.auth.setSession({
                            access_token: parsed.access_token,
                            refresh_token: parsed.refresh_token,
                        });
                        sessionToken = restored?.session?.access_token ?? null;
                    }
                }
            }
        } catch (sessionErr) {
            console.warn('[FacebookCallback] Could not get session:', sessionErr);
        }

        const EDGE_FN_URL =
            'https://ufswxmvxpydqonkrdabu.supabase.co/functions/v1/facebook-oauth';

        const redirect_uri = window.location.origin + '/auth/facebook/callback';
        const requestBody = { code, user_id: userId, redirect_uri };
        console.log('[FacebookCallback] Edge Function URL:', EDGE_FN_URL);
        console.log('[FacebookCallback] Request body:', { code: code.slice(0, 12) + '…', user_id: userId, redirect_uri });
        console.log('[FacebookCallback] Session token present:', !!sessionToken);

        let res;
        try {
            res = await fetch(EDGE_FN_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(sessionToken ? { 'Authorization': `Bearer ${sessionToken}` } : {}),
                },
                body: JSON.stringify(requestBody),
            });
        } catch (networkErr) {
            console.error('[FacebookCallback] Network error reaching Edge Function:', networkErr);
            throw new Error('Could not reach the server. Check your internet connection and try again.');
        }

        // Log the raw response status before parsing
        console.log('[FacebookCallback] Edge Function response status:', res.status, res.statusText);

        let data;
        try {
            data = await res.json();
        } catch {
            throw new Error(`Edge Function returned an unreadable response (HTTP ${res.status}).`);
        }

        console.log('[FacebookCallback] Edge Function response body:', JSON.stringify(data, null, 2));

        if (!res.ok || data?.error) {
            const msg = data?.error ?? `Unexpected error from server (HTTP ${res.status}).`;
            // Surface any extra FB-level details
            if (data?.warnings?.length > 0) {
                console.warn('[FacebookCallback] Edge Function warnings:', data.warnings);
            }
            throw new Error(msg);
        }

        const accounts = data?.connected ?? [];
        setConnectedAccounts(accounts);
        setPhase('success');

        const fbPages = accounts.filter(a => a.platform === 'facebook');
        const igAccounts = accounts.filter(a => a.platform === 'instagram');

        const summary = [
            fbPages.length > 0 ? `${fbPages.length} Facebook page${fbPages.length > 1 ? 's' : ''}` : '',
            igAccounts.length > 0 ? `${igAccounts.length} Instagram account${igAccounts.length > 1 ? 's' : ''}` : '',
        ].filter(Boolean).join(' & ');

        setStatusMessage(`Successfully connected ${summary || 'your accounts'}!`);

        showToast(`Connected ${summary || 'accounts'} ✓`, 'success');

        if (data?.warnings?.length > 0) {
            console.warn('[FacebookCallback] Warnings:', data.warnings);
        }

        scheduleRedirect(2500);
    };

    const scheduleRedirect = (delay = 4000) => {
        setTimeout(() => navigate('/dashboard/accounts'), delay);
    };

    return (
        <div style={{
            height: '100vh',
            width: '100vw',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'linear-gradient(135deg, #0B0E14 0%, #0f1319 60%, #12161e 100%)',
            fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
            padding: '1rem',
        }}>
            <div style={{
                background: 'rgba(255,255,255,0.03)',
                border: `1px solid ${phase === 'success' ? 'rgba(51,198,137,0.25)' : phase === 'error' ? 'rgba(239,68,68,0.2)' : 'rgba(255,255,255,0.07)'}`,
                borderRadius: '20px',
                padding: '3rem 2.5rem',
                maxWidth: '480px',
                width: '100%',
                textAlign: 'center',
                boxShadow: phase === 'success'
                    ? '0 0 60px rgba(51,198,137,0.08)'
                    : phase === 'error'
                        ? '0 0 60px rgba(239,68,68,0.06)'
                        : '0 0 60px rgba(228,64,95,0.08)',
                transition: 'all 0.4s ease',
            }}>
                {/* Icon area */}
                <div style={{
                    width: '72px',
                    height: '72px',
                    borderRadius: '50%',
                    background: phase === 'success'
                        ? 'rgba(51,198,137,0.12)'
                        : phase === 'error'
                            ? 'rgba(239,68,68,0.1)'
                            : 'rgba(228,64,95,0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1.5rem',
                    position: 'relative',
                }}>
                    {phase === 'processing' && (
                        <>
                            <Instagram size={32} color="#E4405F" />
                            <div style={{
                                position: 'absolute',
                                inset: '-4px',
                                borderRadius: '50%',
                                border: '3px solid transparent',
                                borderTop: '3px solid #E4405F',
                                animation: 'fbcb-spin 1s linear infinite',
                            }} />
                        </>
                    )}
                    {phase === 'success' && (
                        <CheckCircle size={36} color="#33C689" />
                    )}
                    {phase === 'error' && (
                        <XCircle size={36} color="#EF4444" />
                    )}
                </div>

                {/* Title */}
                <h2 style={{
                    color: phase === 'success' ? '#33C689' : phase === 'error' ? '#EF4444' : '#F1F5F9',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    marginBottom: '0.6rem',
                    letterSpacing: '-0.02em',
                }}>
                    {phase === 'processing' && 'Connecting to Facebook…'}
                    {phase === 'success' && 'Connected!'}
                    {phase === 'error' && 'Connection Failed'}
                </h2>

                {/* Status message */}
                <p style={{
                    color: '#94A3B8',
                    fontSize: '0.9rem',
                    lineHeight: 1.6,
                    marginBottom: connectedAccounts.length > 0 ? '1.5rem' : '0',
                }}>
                    {statusMessage}
                </p>

                {/* Connected accounts list */}
                {connectedAccounts.length > 0 && (
                    <div style={{
                        background: 'rgba(51,198,137,0.06)',
                        border: '1px solid rgba(51,198,137,0.15)',
                        borderRadius: '12px',
                        padding: '0.85rem 1rem',
                        marginBottom: '1.5rem',
                        textAlign: 'left',
                    }}>
                        {connectedAccounts.map((acc, idx) => (
                            <div key={idx} style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.6rem',
                                padding: idx > 0 ? '0.4rem 0 0' : '0',
                                borderTop: idx > 0 ? '1px solid rgba(51,198,137,0.1)' : 'none',
                                marginTop: idx > 0 ? '0.4rem' : '0',
                            }}>
                                <div style={{
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '50%',
                                    background: acc.platform === 'facebook'
                                        ? 'linear-gradient(135deg, #1877F2, #0a4fa8)'
                                        : 'linear-gradient(135deg, #833AB4, #E1306C, #F77737)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                }}>
                                    {acc.platform === 'facebook'
                                        ? <Facebook size={14} color="#fff" />
                                        : <Instagram size={14} color="#fff" />}
                                </div>
                                <div>
                                    <div style={{ color: '#F1F5F9', fontWeight: 600, fontSize: '0.85rem' }}>
                                        {acc.platform === 'instagram' && acc.instagram_username
                                            ? `@${acc.instagram_username}`
                                            : acc.account_name || 'Account'}
                                    </div>
                                    <div style={{ color: '#64748B', fontSize: '0.75rem' }}>
                                        {acc.platform === 'facebook' ? 'Facebook Page' : `via ${acc.account_name}`}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Error detail */}
                {phase === 'error' && error && (
                    <div style={{
                        background: 'rgba(239,68,68,0.06)',
                        border: '1px solid rgba(239,68,68,0.15)',
                        borderRadius: '10px',
                        padding: '0.75rem 1rem',
                        marginBottom: '1.5rem',
                        color: '#FCA5A5',
                        fontSize: '0.8rem',
                        lineHeight: 1.5,
                        textAlign: 'left',
                    }}>
                        {error}
                    </div>
                )}

                {/* Redirect indicator */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    color: '#475569',
                    fontSize: '0.78rem',
                    marginTop: phase !== 'processing' ? '1rem' : '0',
                }}>
                    <Loader size={12} style={{ animation: 'fbcb-spin 2s linear infinite' }} />
                    Redirecting to Connected Accounts…
                </div>
            </div>

            <style>{`
                @keyframes fbcb-spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
};

export default FacebookCallback;
