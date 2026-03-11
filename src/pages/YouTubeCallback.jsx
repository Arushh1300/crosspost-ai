import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';

const YouTubeCallback = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [status, setStatus] = useState('Processing YouTube Connection...');

    useEffect(() => {
        let isMounted = true;
        const processYouTubeOAuth = async () => {
            try {
                // The URL will have #access_token=...&provider_token=...
                const hashParams = new URLSearchParams(window.location.hash.substring(1));
                const providerToken = hashParams.get('provider_token');
                const accessToken = hashParams.get('access_token');

                const errorDesc = hashParams.get('error_description');
                if (errorDesc) {
                    throw new Error(decodeURIComponent(errorDesc).replace(/\+/g, ' '));
                }

                const searchParams = new URLSearchParams(window.location.search);
                const queryErrorDesc = searchParams.get('error_description');
                if (queryErrorDesc) {
                    throw new Error(decodeURIComponent(queryErrorDesc).replace(/\+/g, ' '));
                }

                // Clear the hash quickly
                window.history.replaceState(null, '', window.location.pathname);

                const originalSessionStr = localStorage.getItem('pre_oauth_session');
                if (!originalSessionStr) {
                    throw new Error("No original session found. Please log in again.");
                }

                const originalSession = JSON.parse(originalSessionStr);

                if (!providerToken && !accessToken) {
                    throw new Error("No tokens found in URL.");
                }

                const tokenToStore = providerToken || accessToken;

                // Restore original session 
                const { error: sessionError } = await supabase.auth.setSession({
                    access_token: originalSession.access_token,
                    refresh_token: originalSession.refresh_token,
                });

                if (sessionError) throw sessionError;

                let channelName = null;
                try {
                    const channelRes = await fetch(
                        'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
                        { headers: { Authorization: `Bearer ${tokenToStore}` } }
                    );
                    if (channelRes.ok) {
                        const channelData = await channelRes.json();
                        if (channelData.items?.length > 0) {
                            channelName = channelData.items[0].snippet.title;
                        }
                    }
                } catch (e) {
                    console.warn('Could not fetch channel name:', e);
                }

                // Insert connection
                const { error: insertError } = await supabase
                    .from('connected_accounts')
                    .insert({
                        user_id: originalSession.user.id,
                        platform: 'youtube',
                        account_name: channelName || `YouTube Channel`,
                        access_token: tokenToStore,
                        created_at: new Date().toISOString(),
                    });

                if (insertError) {
                    console.error('Error saving YouTube connection:', insertError);
                    throw new Error('Failed to save YouTube connection');
                }

                if (isMounted) showToast(`YouTube channel "${channelName || 'Unknown'}" connected!`, 'success');

            } catch (err) {
                console.error("YouTube OAuth Error:", err);
                if (isMounted) showToast(err.message || 'Failed to connect YouTube', 'error');
            } finally {
                localStorage.removeItem('pre_oauth_session');
                setTimeout(() => {
                    if (isMounted) navigate('/dashboard/accounts');
                }, 1000);
            }
        };

        processYouTubeOAuth();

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
                borderTop: '3px solid #5E6AD2',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
            }} />
            <div>{status}</div>
            <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        </div>
    );
};

export default YouTubeCallback;
