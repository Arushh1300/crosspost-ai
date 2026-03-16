import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';

const InstagramCallback = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [status, setStatus] = useState('Processing Facebook/Instagram Connection...');

    useEffect(() => {
        let isMounted = true;
        const processFacebookOAuth = async () => {
            try {
                let providerToken = null;

                // 1. Try to read from the hash first
                const hashStr = window.location.hash;
                if (hashStr && hashStr.length > 1) {
                    const hashParams = new URLSearchParams(hashStr.substring(1));
                    providerToken = hashParams.get('provider_token');

                    const errorDesc = hashParams.get('error_description');
                    if (errorDesc) {
                        throw new Error(decodeURIComponent(errorDesc).replace(/\+/g, ' '));
                    }
                }

                const searchParams = new URLSearchParams(window.location.search);
                const queryErrorDesc = searchParams.get('error_description');
                if (queryErrorDesc) {
                    throw new Error(decodeURIComponent(queryErrorDesc).replace(/\+/g, ' '));
                }

                // Clear the hash quickly
                if (hashStr) {
                    window.history.replaceState(null, '', window.location.pathname);
                }

                // 2. Fallback to Supabase session if tokens are missing in hash
                const { data: { session: currentSession } } = await supabase.auth.getSession();
                if (!providerToken && currentSession) {
                    providerToken = currentSession.provider_token;
                }

                const originalSessionStr = localStorage.getItem('pre_oauth_session');
                if (!originalSessionStr) {
                    throw new Error("No original session found. Please try connecting again.");
                }

                const originalSession = JSON.parse(originalSessionStr);

                if (!providerToken) {
                    throw new Error("No provider token found. The connection may have failed or timed out.");
                }

                // Restore original session 
                const { error: sessionError } = await supabase.auth.setSession({
                    access_token: originalSession.access_token,
                    refresh_token: originalSession.refresh_token,
                });

                if (sessionError) throw sessionError;

                const fbToken = providerToken;

                try {
                    const pagesRes = await fetch(`https://graph.facebook.com/v19.0/me/accounts?fields=id,name,access_token&access_token=${fbToken}`);
                    const pagesData = await pagesRes.json();

                    if (pagesData.data && pagesData.data.length > 0) {
                        for (const page of pagesData.data) {
                            // Insert Facebook Page
                            await supabase.from('connected_accounts').insert({
                                user_id: originalSession.user.id,
                                platform: 'facebook',
                                account_id: page.id,
                                account_name: page.name,
                                access_token: page.access_token,
                                created_at: new Date().toISOString()
                            });

                            // Fetch Instagram Business Account
                            const igRes = await fetch(`https://graph.facebook.com/v19.0/${page.id}?fields=instagram_business_account&access_token=${page.access_token}`);
                            const igData = await igRes.json();

                            if (igData.instagram_business_account) {
                                await supabase.from('connected_accounts').insert({
                                    user_id: originalSession.user.id,
                                    platform: 'instagram',
                                    account_id: igData.instagram_business_account.id,
                                    account_name: page.name,
                                    access_token: page.access_token,
                                    created_at: new Date().toISOString()
                                });
                            }
                        }
                    }
                } catch (e) {
                    console.error('Error fetching Facebook Pages / IG Business Accounts:', e);
                    throw new Error('Failed to fetch Facebook Pages.');
                }

                if (isMounted) showToast('Successfully connected Facebook/Instagram!', 'success');

            } catch (err) {
                console.error("Facebook OAuth Error:", err);
                if (isMounted) showToast(err.message || 'Failed to connect Facebook', 'error');
            } finally {
                localStorage.removeItem('pre_oauth_session');
                setTimeout(() => {
                    if (isMounted) navigate('/dashboard/accounts');
                }, 1000);
            }
        };

        processFacebookOAuth();

        return () => {
            isMounted = false;
        };
    }, [navigate, showToast]);

    return (
        <div style={{
            height: '100vh',
            width: '100vw',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#0B0E14',
            color: '#94A3B8',
            flexDirection: 'column',
            gap: '1rem',
            fontFamily: 'Inter, system-ui, sans-serif',
        }}>
            <div style={{
                width: '32px',
                height: '32px',
                border: '3px solid rgba(255,255,255,0.1)',
                borderTop: '3px solid #E4405F',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
            }} />
            <div>{status}</div>
            <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        </div>
    );
};

export default InstagramCallback;
