import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';

/**
 * YouTubeCallback
 *
 * Handles the OAuth redirect from Google after the user approves the YouTube
 * permissions.  The flow is:
 *
 *   1. Supabase redirects back here with tokens in the URL hash.
 *   2. We extract provider_token (YouTube token) + Supabase access_token.
 *   3. We restore the original Supabase session that was saved before the OAuth
 *      redirect so the user is NOT logged out.
 *   4. We fetch the YouTube channel name using the provider token.
 *   5. We insert a row into connected_accounts.
 *   6. We navigate back to /dashboard/accounts.
 *
 * This component is registered at both:
 *   /youtube-callback            (primary — used as the Supabase/Google redirect URI)
 *   /api/auth/youtube/callback   (alias — kept for backwards-compat / local testing)
 */
const YouTubeCallback = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [status, setStatus] = useState('Connecting your YouTube account…');
    const [isError, setIsError] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const processYouTubeOAuth = async () => {
            try {
                // ----------------------------------------------------------------
                // Step 1 — Extract tokens from the URL hash that Supabase appended
                // ----------------------------------------------------------------
                let providerToken = null;  // Google / YouTube access token
                let supabaseAccessToken = null;
                let supabaseRefreshToken = null;

                const hashStr = window.location.hash;
                if (hashStr && hashStr.length > 1) {
                    const hashParams = new URLSearchParams(hashStr.substring(1));

                    // Bubble up OAuth errors immediately
                    const errorDesc = hashParams.get('error_description');
                    if (errorDesc) {
                        throw new Error(decodeURIComponent(errorDesc).replace(/\+/g, ' '));
                    }

                    providerToken      = hashParams.get('provider_token');
                    supabaseAccessToken  = hashParams.get('access_token');
                    supabaseRefreshToken = hashParams.get('refresh_token');
                }

                // Also check query string for error params
                const searchParams = new URLSearchParams(window.location.search);
                const queryError = searchParams.get('error_description') || searchParams.get('error');
                if (queryError) {
                    throw new Error(decodeURIComponent(queryError).replace(/\+/g, ' '));
                }

                // Clean the URL immediately so tokens aren't visible in the address bar
                window.history.replaceState(null, '', window.location.pathname);

                // ----------------------------------------------------------------
                // Step 2 — Fall back to the current Supabase session if needed
                // ----------------------------------------------------------------
                if (!providerToken) {
                    const { data: { session: currentSession } } = await supabase.auth.getSession();
                    if (currentSession) {
                        providerToken        = currentSession.provider_token;
                        supabaseAccessToken  = supabaseAccessToken  || currentSession.access_token;
                        supabaseRefreshToken = supabaseRefreshToken || currentSession.refresh_token;
                    }
                }

                // ----------------------------------------------------------------
                // Step 3 — Check we actually got a token
                // ----------------------------------------------------------------
                if (!providerToken) {
                    // Exact log message requested by the user
                    console.error('YouTube OAuth failed: token not received');
                    throw new Error('YouTube OAuth failed: token not received. Please try connecting again.');
                }

                // ----------------------------------------------------------------
                // Step 4 — Restore the original Supabase session so the user
                //           remains logged in as themselves (not as Google)
                // ----------------------------------------------------------------
                setStatus('Restoring your session…');

                const originalSessionStr = localStorage.getItem('pre_oauth_session');
                if (!originalSessionStr) {
                    throw new Error('Session data missing. Please try connecting again.');
                }

                const originalSession = JSON.parse(originalSessionStr);

                const { error: sessionError } = await supabase.auth.setSession({
                    access_token:  originalSession.access_token,
                    refresh_token: originalSession.refresh_token,
                });

                if (sessionError) {
                    console.error('Session restore error:', sessionError);
                    throw new Error('Could not restore your session. Please log in again.');
                }

                // ----------------------------------------------------------------
                // Step 5 — Fetch the YouTube channel name for a friendlier label
                // ----------------------------------------------------------------
                setStatus('Fetching your YouTube channel…');

                let channelName = null;
                let channelId = null;
                let channelThumbnail = null;
                try {
                    const channelRes = await fetch(
                        'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
                        { headers: { Authorization: `Bearer ${providerToken}` } }
                    );
                    if (channelRes.ok) {
                        const channelData = await channelRes.json();
                        if (channelData.items?.length > 0) {
                            const item = channelData.items[0];
                            channelId = item.id;
                            channelName = item.snippet.title;
                            channelThumbnail = item.snippet.thumbnails?.default?.url || item.snippet.thumbnails?.high?.url;
                        }
                    } else {
                        console.warn('YouTube channel API returned', channelRes.status);
                    }
                } catch (e) {
                    console.warn('Could not fetch YouTube channel details:', e);
                }

                // ----------------------------------------------------------------
                // Step 6 — Persist the connection in Supabase
                // ----------------------------------------------------------------
                setStatus('Saving your YouTube connection…');

                const { error: insertError } = await supabase
                    .from('connected_accounts')
                    .insert({
                        user_id:      originalSession.user.id,
                        platform:     'youtube',
                        account_name: channelName || 'YouTube Channel',
                        channel_id:   channelId,
                        channel_name: channelName || 'YouTube Channel',
                        channel_thumbnail: channelThumbnail,
                        access_token: providerToken,
                        created_at:   new Date().toISOString(),
                    });

                if (insertError) {
                    console.error('Error saving YouTube connection:', insertError);
                    throw new Error('Failed to save YouTube connection to database.');
                }

                if (isMounted) {
                    setStatus('YouTube Connected! Redirecting…');
                    showToast(
                        `YouTube${channelName ? ` – "${channelName}"` : ''} connected successfully!`,
                        'success'
                    );
                }

            } catch (err) {
                console.error('YouTube OAuth Error:', err);
                if (isMounted) {
                    setIsError(true);
                    setStatus(err.message || 'Failed to connect YouTube');
                    showToast(err.message || 'Failed to connect YouTube', 'error');
                }
            } finally {
                localStorage.removeItem('pre_oauth_session');
                setTimeout(() => {
                    if (isMounted) navigate('/dashboard/accounts');
                }, 1500);
            }
        };

        processYouTubeOAuth();

        return () => { isMounted = false; };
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
            {!isError && (
                <div style={{
                    width: '32px',
                    height: '32px',
                    border: '3px solid rgba(255,255,255,0.1)',
                    borderTop: '3px solid #FF0000',
                    borderRadius: '50%',
                    animation: 'spin 1s linear infinite',
                }} />
            )}
            {isError && (
                <div style={{ fontSize: '2rem' }}>⚠️</div>
            )}
            <div style={{
                fontSize: '0.95rem',
                textAlign: 'center',
                maxWidth: '320px',
                lineHeight: '1.5',
                color: isError ? '#EF4444' : '#94A3B8',
            }}>
                {status}
            </div>
            <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        </div>
    );
};

export default YouTubeCallback;
