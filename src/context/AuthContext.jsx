import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [authError, setAuthError] = useState(null);
    const navigate = useNavigate();

    useEffect(() => {
        // Check active session safely
        const checkSession = async () => {
            try {
                // If we are currently processing an OAuth callback, Supabase may temporarily hand
                // us the third-party provider's identity. 
                // Restore the real user state synchronously via the pre_oauth payload instead.
                const preOAuthStr = localStorage.getItem('pre_oauth_session');
                if (preOAuthStr) {
                    try {
                        const parsed = JSON.parse(preOAuthStr);
                        if (parsed?.user) {
                            setUser(parsed.user);
                            return; // Skip fetching the temporary Google/Facebook user entirely
                        }
                    } catch (e) {
                        console.error("Failed to parse pre_oauth_session", e);
                    }
                }

                // Query for active session token first
                const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
                
                if (sessionError || !sessionData?.session) {
                    if (sessionError) console.error("Session fetch error:", sessionError);
                    setUser(null);
                    return;
                }

                // Valid session token found—now formally verify the secure user identity
                const { data: userData, error: userError } = await supabase.auth.getUser();
                
                if (userError) {
                    console.error("Auth user fetch error:", userError);
                    setAuthError(userError.message || "Could not securely verify user proxy. Please log in again.");
                    setUser(null); // Boot user out if there is a fake payload
                    return;
                }

                setUser(userData?.user ?? null);
            } catch (err) {
                console.error("Unexpected error checking session:", err);
                setAuthError(err.message || "An unexpected error occurred reading your session.");
                setUser(null); 
            } finally {
                setLoading(false);
            }
        };

        checkSession();

        // Listen for changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
            const isOAuthFlowActive = !!localStorage.getItem('pre_oauth_session');

            // If OAuth process is running, ignore events that would
            // replace the current user with the temporary OAuth identity
            if (isOAuthFlowActive) {
                console.log(`[AuthContext] Ignoring ${event} event — OAuth flow is active`);
                return;
            }

            try {
                const { data } = await supabase.auth.getUser();
                setUser(data?.user ?? null);
            } catch (error) {
                console.error("Error confirming user identity:", error);
            } finally {
                setLoading(false);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    const upsertProfile = async (user) => {
        if (!user) return;
        try {
            const { error } = await supabase
                .from('profiles')
                .upsert({
                    id: user.id,
                    email: user.email,
                });

            if (error) {
                console.error('Error upserting profile:', error);
            }
        } catch (err) {
            console.error('Unexpected error upserting profile:', err);
        }
    };

    const login = async (email, password) => {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        if (error) throw error;

        if (data.user) {
            await upsertProfile(data.user);
        }

        return data.user;
    };

    const signup = async (email, password, name) => {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: name,
                },
            },
        });

        if (error) throw error;

        if (data.user) {
            await upsertProfile(data.user);
        }

        return data.user;
    };

    const logout = async () => {
        const { error } = await supabase.auth.signOut();
        if (error) console.error('Error signing out:', error);

        setUser(null);
        navigate('/login');
    };

    const loginWithDemo = () => {
        setUser({
            id: 'demo-user-123',
            email: 'demo@crosspost.ai',
            user_metadata: {
                full_name: 'Demo User'
            }
        });
        navigate('/dashboard');
    };

    const value = {
        user,
        loading,
        login,
        signup,
        logout,
        loginWithDemo,
        isAuthenticated: !!user
    };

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
                gap: '1rem'
            }}>
                <div className="loading-spinner" style={{
                    width: '32px',
                    height: '32px',
                    border: '3px solid rgba(255,255,255,0.1)',
                    borderTop: '3px solid var(--primary, #5E6AD2)',
                    borderRadius: '50%',
                    animation: 'spin 1s linear infinite'
                }}></div>
                <div>Initializing application...</div>
                <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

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
                gap: '1rem'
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
                        cursor: 'pointer'
                    }}
                >
                    Return to Login
                </button>
            </div>
        );
    }

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export const ProtectedRoute = ({ children }) => {
    const { user, loading } = useAuth();

    if (loading) {
        return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'var(--bg-app)', color: 'var(--text-muted)' }}>Loading session...</div>;
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return children;
};
