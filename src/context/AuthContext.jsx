import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

// Maximum ms to block the UI waiting for a session response
const AUTH_TIMEOUT_MS = 3000;

export const AuthProvider = ({ children }) => {
    const [user, setUser]         = useState(null);
    const [loading, setLoading]   = useState(true);
    const [authError, setAuthError] = useState(null);
    const navigate                = useNavigate();
    const isMounted               = useRef(true);
    // Ref mirror of `loading` so the fallback timer always reads live state
    // without capturing a stale closure value.
    const loadingRef              = useRef(true);

    useEffect(() => {
        isMounted.current = true;
        console.log('[Auth] Auth loading started');

        // ── Fallback: never block the UI longer than AUTH_TIMEOUT_MS ─────────
        // Use loadingRef (not the `loading` closure value) so we always read
        // the live flag, even if React batched the state update.
        const fallbackTimer = setTimeout(() => {
            if (isMounted.current && loadingRef.current) {
                console.log('[Auth] Fallback triggered — resolving loading after timeout');
                loadingRef.current = false;
                setLoading(false);
                // NOTE: we deliberately do NOT touch `user` here — we just
                // unblock the UI. The real session response may still arrive
                // and will update `user` whenever it does.
            }
        }, AUTH_TIMEOUT_MS);

        const checkSession = async () => {
            try {
                // If an OAuth connect-flow is in progress, restore the real
                // logged-in user from the snapshot saved before the redirect.
                const preOAuthStr = localStorage.getItem('pre_oauth_session');
                if (preOAuthStr) {
                    try {
                        const parsed = JSON.parse(preOAuthStr);
                        if (parsed?.user) {
                            if (isMounted.current) setUser(parsed.user);
                            console.log('[Auth] Auth resolved (pre_oauth_session)');
                            return; // skip temporary OAuth identity
                        }
                    } catch (e) {
                        console.error('[Auth] Failed to parse pre_oauth_session', e);
                    }
                }

                // Primary session check
                const { data: sessionData, error: sessionError } =
                    await supabase.auth.getSession();

                if (!isMounted.current) return;

                if (sessionError || !sessionData?.session) {
                    if (sessionError) console.error('[Auth] Session fetch error:', sessionError);
                    setUser(null);
                    console.log('[Auth] Auth resolved — no session found');
                    return;
                }

                // Valid token: verify the actual secure user identity
                const { data: userData, error: userError } =
                    await supabase.auth.getUser();

                if (!isMounted.current) return;

                if (userError) {
                    console.error('[Auth] User verify error:', userError);
                    setAuthError(userError.message || 'Could not verify user. Please log in again.');
                    setUser(null);
                    return;
                }

                setUser(userData?.user ?? null);
                console.log('[Auth] Auth resolved — session valid');
            } catch (err) {
                console.error('[Auth] Unexpected session error:', err);
                if (isMounted.current) {
                    setAuthError(err.message || 'Unexpected error reading your session.');
                    setUser(null);
                }
            } finally {
                // Clear the fallback so it doesn't fire after we've already resolved
                clearTimeout(fallbackTimer);
                if (isMounted.current) {
                    loadingRef.current = false;
                    setLoading(false);
                }
            }
        };

        checkSession();

        // ── Real-time auth state listener ─────────────────────────────────────
        // Supabase fires this synchronously for the initial session on mount
        // (before checkSession resolves), and then again for every subsequent
        // SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, etc.
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            (event, session) => {
                if (!isMounted.current) return;

                // During an OAuth account-connect flow we've saved the real
                // user in localStorage so we can ignore the temporary OAuth
                // provider identity that Supabase briefly hands us.
                const isOAuthFlowActive = !!localStorage.getItem('pre_oauth_session');
                if (isOAuthFlowActive) {
                    console.log(`[Auth] Ignoring ${event} — OAuth connect-flow active`);
                    return;
                }

                console.log(`[Auth] Event: ${event}`);

                switch (event) {
                    case 'SIGNED_IN':
                    case 'TOKEN_REFRESHED':
                    case 'USER_UPDATED':
                        // session.user is already verified by Supabase — use it
                        // directly without an extra getUser() network round-trip.
                        setUser(session?.user ?? null);
                        loadingRef.current = false;
                        setLoading(false);
                        break;

                    case 'SIGNED_OUT':
                        // Clear immediately — no need to call the network.
                        setUser(null);
                        loadingRef.current = false;
                        setLoading(false);
                        break;

                    case 'INITIAL_SESSION':
                        // Fired once on mount. checkSession() handles the
                        // secure getUser() verification so we skip here to
                        // avoid a duplicate state update.
                        break;

                    default:
                        // Unknown event — update from session if available.
                        if (session?.user) setUser(session.user);
                        break;
                }
            }
        );

        return () => {
            isMounted.current = false;
            clearTimeout(fallbackTimer);
            subscription.unsubscribe();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ─── Auth actions ─────────────────────────────────────────────────────────

    const upsertProfile = async (user) => {
        if (!user) return;
        try {
            const { error } = await supabase
                .from('profiles')
                .upsert({ id: user.id, email: user.email });
            if (error) console.error('[Auth] Error upserting profile:', error);
        } catch (err) {
            console.error('[Auth] Unexpected upsert error:', err);
        }
    };

    const login = async (email, password) => {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data.user) await upsertProfile(data.user);
        return data.user;
    };

    const signup = async (email, password, name) => {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: { data: { full_name: name } },
        });
        if (error) throw error;
        if (data.user) await upsertProfile(data.user);
        return data.user;
    };

    const logout = async () => {
        const { error } = await supabase.auth.signOut();
        if (error) console.error('[Auth] Sign-out error:', error);
        setUser(null);
        navigate('/login');
    };

    const loginWithDemo = () => {
        setUser({
            id: 'demo-user-123',
            email: 'demo@crosspost.ai',
            user_metadata: { full_name: 'Demo User' },
        });
        navigate('/dashboard');
    };

    // ─── Inline loading screen (max 3 s) ─────────────────────────────────────
    if (loading) {
        return (
            <div style={{
                height: '100vh',
                width: '100vw',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--bg-app, #0B0E14)',
                color: 'var(--text-muted, #94A3B8)',
                flexDirection: 'column',
                gap: '1rem',
            }}>
                <div style={{
                    width: '36px',
                    height: '36px',
                    border: '3px solid rgba(255,255,255,0.08)',
                    borderTop: '3px solid var(--primary, #5E6AD2)',
                    borderRadius: '50%',
                    animation: 'auth-spin 0.8s linear infinite',
                }} />
                <div style={{ fontSize: '0.9rem', letterSpacing: '0.02em' }}>
                    Initializing CrossPost AI…
                </div>
                <style>{`
                    @keyframes auth-spin {
                        0%   { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                `}</style>
            </div>
        );
    }

    // ─── Auth error screen ────────────────────────────────────────────────────
    if (authError && !user) {
        return (
            <div style={{
                height: '100vh',
                width: '100vw',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--bg-app, #0B0E14)',
                color: '#ef4444',
                flexDirection: 'column',
                gap: '1rem',
            }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 600 }}>Authentication Error</div>
                <div style={{ color: 'var(--text-muted)' }}>{authError}</div>
                <button
                    onClick={() => { setAuthError(null); navigate('/login'); }}
                    style={{
                        marginTop: '1rem',
                        padding: '0.5rem 1rem',
                        background: 'var(--primary, #5E6AD2)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                    }}
                >
                    Return to Login
                </button>
            </div>
        );
    }

    return (
        <AuthContext.Provider value={{ user, loading, login, signup, logout, loginWithDemo, isAuthenticated: !!user }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within an AuthProvider');
    return context;
};

// ── ProtectedRoute ─────────────────────────────────────────────────────────────
// By the time this renders, `loading` is always false (AuthProvider blocks above).
// We just check for a user; if absent, redirect to login.
export const ProtectedRoute = ({ children }) => {
    const { user, loading } = useAuth();

    if (loading) {
        // Shouldn't normally be reached since AuthProvider handles the loading
        // screen, but kept as a safety net.
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh',
                background: 'var(--bg-app)',
                color: 'var(--text-muted)',
            }}>
                Loading session…
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return children;
};
