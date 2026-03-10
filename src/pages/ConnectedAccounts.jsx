import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
    Youtube, Facebook, Linkedin, Instagram,
    Plus, Trash2, User, ChevronDown, Shield, RefreshCw
} from 'lucide-react';
import './ConnectedAccounts.css';

const PLATFORMS = [
    {
        id: 'youtube',
        name: 'YouTube',
        icon: Youtube,
        color: '#FF0000',
        supportsMultiple: true,
        description: 'Upload videos to your YouTube channels',
    },
    {
        id: 'instagram',
        name: 'Instagram',
        icon: Instagram,
        color: '#E4405F',
        supportsMultiple: true,
        description: 'Post Reels to your Instagram accounts',
    },
    {
        id: 'linkedin',
        name: 'LinkedIn',
        icon: Linkedin,
        color: '#0A66C2',
        supportsMultiple: false,
        description: 'Share videos on LinkedIn',
    },
    {
        id: 'facebook',
        name: 'Facebook',
        icon: Facebook,
        color: '#1877F2',
        supportsMultiple: false,
        description: 'Post to Facebook pages',
    },
];

const ConnectedAccounts = () => {
    const { user } = useAuth();
    const { showToast } = useToast();
    const [accounts, setAccounts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processingId, setProcessingId] = useState(null);
    const [expandedPlatform, setExpandedPlatform] = useState(null);

    const popupIntervalRef = useRef(null);

    useEffect(() => {
        if (user) loadAccounts();
    }, [user]);

    useEffect(() => {
        localStorage.removeItem('youtube_oauth_in_progress');
        return () => {
            if (popupIntervalRef.current) clearInterval(popupIntervalRef.current);
            localStorage.removeItem('youtube_oauth_in_progress');
        };
    }, []);

    const loadAccounts = async () => {
        try {
            const { data, error } = await supabase
                .from('connected_accounts')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: true });

            if (error) throw error;
            setAccounts(data || []);
        } catch (error) {
            console.error('Error loading accounts:', error);
            showToast('Failed to load accounts', 'error');
        } finally {
            setLoading(false);
        }
    };

    const getAccountsForPlatform = (platformId) => {
        return accounts.filter(a => a.platform === platformId);
    };

    const getAccountDisplayName = (account) => {
        return account.account_name || account.channel_name || `Account #${account.id?.slice(-4) || '—'}`;
    };

    // Connect a new account for a platform
    const connectAccount = async (platform) => {
        if (platform.id === 'youtube') {
            await connectYouTube();
        } else if (platform.id === 'facebook' || platform.id === 'instagram') {
            await connectFacebook();
        } else {
            // Generic connect (demo insert)
            setProcessingId(platform.id);
            try {
                const existingAccounts = getAccountsForPlatform(platform.id);
                const accountNum = existingAccounts.length + 1;

                const { data, error } = await supabase
                    .from('connected_accounts')
                    .insert({
                        user_id: user.id,
                        platform: platform.id,
                        account_name: `${platform.name} Account ${accountNum}`,
                        access_token: 'temp_token_for_demo',
                    })
                    .select()
                    .single();

                if (error) throw error;

                setAccounts(prev => [...prev, data]);
                showToast(`Connected to ${platform.name}`, 'success');
            } catch (error) {
                console.error('Error connecting account:', error);
                showToast(`Failed to connect ${platform.name}`, 'error');
            } finally {
                setProcessingId(null);
            }
        }
    };

    // Disconnect a specific account by its DB id
    const disconnectAccount = async (account) => {
        const platform = PLATFORMS.find(p => p.id === account.platform);
        setProcessingId(account.id);
        try {
            const { error } = await supabase
                .from('connected_accounts')
                .delete()
                .eq('id', account.id);

            if (error) throw error;

            setAccounts(prev => prev.filter(a => a.id !== account.id));
            showToast(`Disconnected ${getAccountDisplayName(account)}`, 'default');
        } catch (error) {
            console.error('Error disconnecting account:', error);
            showToast('Failed to disconnect account', 'error');
        } finally {
            setProcessingId(null);
        }
    };

    const connectYouTube = async () => {
        try {
            const { data: { session: originalSession } } = await supabase.auth.getSession();
            if (!originalSession) {
                showToast('You must be logged in to connect YouTube', 'error');
                return;
            }

            localStorage.setItem('youtube_oauth_in_progress', 'true');

            const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
            const redirectTo = `${window.location.origin}/youtube-callback`;
            const scopes = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly';

            const authUrl = `${supabaseUrl}/auth/v1/authorize?provider=google&scopes=${encodeURIComponent(scopes)}&redirect_to=${encodeURIComponent(redirectTo)}`;

            const width = 500;
            const height = 600;
            const left = window.screenX + (window.outerWidth - width) / 2;
            const top = window.screenY + (window.outerHeight - height) / 2;
            const popup = window.open(
                authUrl,
                'youtube-oauth',
                `width=${width},height=${height},left=${left},top=${top},scrollbars=yes`
            );

            if (!popup) {
                localStorage.removeItem('youtube_oauth_in_progress');
                showToast('Popup was blocked. Please allow popups for this site.', 'error');
                return;
            }

            setProcessingId('youtube-new');

            popupIntervalRef.current = setInterval(async () => {
                try {
                    if (popup.closed) {
                        clearInterval(popupIntervalRef.current);
                        popupIntervalRef.current = null;
                        localStorage.removeItem('youtube_oauth_in_progress');

                        await supabase.auth.setSession({
                            access_token: originalSession.access_token,
                            refresh_token: originalSession.refresh_token,
                        });

                        setProcessingId(null);
                        return;
                    }

                    const popupUrl = popup.location.href;
                    if (!popupUrl || !popupUrl.startsWith(window.location.origin)) return;

                    const hashParams = new URLSearchParams(popup.location.hash.substring(1));
                    const providerToken = hashParams.get('provider_token');
                    const accessToken = hashParams.get('access_token');

                    if (providerToken || accessToken) {
                        clearInterval(popupIntervalRef.current);
                        popupIntervalRef.current = null;
                        popup.close();

                        const tokenToStore = providerToken || accessToken;

                        // Fetch channel info to get a display name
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

                        // Insert as a NEW row (not upsert) to support multiple accounts
                        const { error: insertError } = await supabase
                            .from('connected_accounts')
                            .insert({
                                user_id: user.id,
                                platform: 'youtube',
                                account_name: channelName || `YouTube Channel`,
                                access_token: tokenToStore,
                                created_at: new Date().toISOString(),
                            });

                        if (insertError) {
                            console.error('Error saving YouTube connection:', insertError);
                            showToast('Failed to save YouTube connection', 'error');
                        } else {
                            showToast(`YouTube channel "${channelName || 'Unknown'}" connected!`, 'success');
                            await loadAccounts();
                        }

                        localStorage.removeItem('youtube_oauth_in_progress');
                        await supabase.auth.setSession({
                            access_token: originalSession.access_token,
                            refresh_token: originalSession.refresh_token,
                        });

                        setProcessingId(null);
                    }
                } catch (e) {
                    // Cross-origin errors are expected
                }
            }, 500);
        } catch (error) {
            console.error('YouTube connection error:', error);
            showToast('An unexpected error occurred while connecting YouTube', 'error');
            localStorage.removeItem('youtube_oauth_in_progress');
            setProcessingId(null);
        }
    };

    const connectFacebook = async () => {
        try {
            const { data: { session: originalSession } } = await supabase.auth.getSession();
            if (!originalSession) {
                showToast('You must be logged in to connect Facebook', 'error');
                return;
            }

            localStorage.setItem('facebook_oauth_in_progress', 'true');

            const redirectTo = `${window.location.origin}/instagram-callback`;

            // Supabase Auth config for Facebook
            const { data, error } = await supabase.auth.signInWithOAuth({
                provider: "facebook",
                options: {
                    scopes: 'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish',
                    redirectTo,
                    skipBrowserRedirect: true
                }
            });

            if (error) throw error;

            const width = 500;
            const height = 600;
            const left = window.screenX + (window.outerWidth - width) / 2;
            const top = window.screenY + (window.outerHeight - height) / 2;
            const popup = window.open(
                data.url,
                'facebook-oauth',
                `width=${width},height=${height},left=${left},top=${top},scrollbars=yes`
            );

            if (!popup) {
                localStorage.removeItem('facebook_oauth_in_progress');
                showToast('Popup was blocked. Please allow popups for this site.', 'error');
                return;
            }

            setProcessingId('facebook-new');

            popupIntervalRef.current = setInterval(async () => {
                try {
                    if (popup.closed) {
                        clearInterval(popupIntervalRef.current);
                        popupIntervalRef.current = null;
                        localStorage.removeItem('facebook_oauth_in_progress');

                        await supabase.auth.setSession({
                            access_token: originalSession.access_token,
                            refresh_token: originalSession.refresh_token,
                        });

                        setProcessingId(null);
                        return;
                    }

                    const popupUrl = popup.location.href;
                    if (!popupUrl || !popupUrl.startsWith(window.location.origin)) return;

                    const hashParams = new URLSearchParams(popup.location.hash.substring(1));
                    const providerToken = hashParams.get('provider_token');

                    if (providerToken) {
                        clearInterval(popupIntervalRef.current);
                        popupIntervalRef.current = null;
                        popup.close();

                        const fbToken = providerToken;

                        // Fetch Facebook Pages
                        try {
                            const pagesRes = await fetch(`https://graph.facebook.com/v19.0/me/accounts?fields=id,name,access_token&access_token=${fbToken}`);
                            const pagesData = await pagesRes.json();

                            if (pagesData.data && pagesData.data.length > 0) {
                                for (const page of pagesData.data) {
                                    // Insert Facebook Page
                                    await supabase.from('connected_accounts').insert({
                                        user_id: user.id,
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
                                            user_id: user.id,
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
                        }

                        showToast('Successfully connected Facebook/Instagram!', 'success');
                        await loadAccounts();

                        localStorage.removeItem('facebook_oauth_in_progress');
                        await supabase.auth.setSession({
                            access_token: originalSession.access_token,
                            refresh_token: originalSession.refresh_token,
                        });

                        setProcessingId(null);
                    }
                } catch (e) {
                    // Cross-origin expected
                }
            }, 500);
        } catch (error) {
            console.error('Facebook connection error:', error);
            showToast('An unexpected error occurred while connecting Facebook', 'error');
            localStorage.removeItem('facebook_oauth_in_progress');
            setProcessingId(null);
        }
    };

    const togglePlatformExpand = (platformId) => {
        setExpandedPlatform(prev => prev === platformId ? null : platformId);
    };

    if (loading) {
        return (
            <div className="accounts-wrapper">
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Loading accounts...
                </div>
            </div>
        );
    }

    const totalAccounts = accounts.length;

    return (
        <div className="accounts-wrapper">
            <div className="accounts-page-header">
                <div>
                    <h1>Connected Accounts</h1>
                    <p>Connect your social profiles to enable auto-publishing. Add multiple channels or pages per platform.</p>
                </div>
                <div className="accounts-summary-badge">
                    <Shield size={14} />
                    {totalAccounts} account{totalAccounts !== 1 ? 's' : ''} connected
                </div>
            </div>

            <div className="platforms-list">
                {PLATFORMS.map(platform => {
                    const platformAccounts = getAccountsForPlatform(platform.id);
                    const isExpanded = expandedPlatform === platform.id || platformAccounts.length > 0;
                    const Icon = platform.icon;
                    const isProcessing = processingId === platform.id || processingId === `${platform.id}-new` || processingId === 'youtube-new' && platform.id === 'youtube';

                    return (
                        <div key={platform.id} className="platform-section">
                            {/* Platform Header */}
                            <div
                                className={`platform-header ${isExpanded ? 'expanded' : ''}`}
                                onClick={() => togglePlatformExpand(platform.id)}
                            >
                                <div className="platform-header-left">
                                    <div className="platform-icon-circle" style={{ '--p-color': platform.color }}>
                                        <Icon size={20} />
                                    </div>
                                    <div className="platform-header-info">
                                        <h3>
                                            {platform.name}
                                            {platform.supportsMultiple && (
                                                <span className="multi-badge">Multi-account</span>
                                            )}
                                        </h3>
                                        <p>{platform.description}</p>
                                    </div>
                                </div>
                                <div className="platform-header-right">
                                    {platformAccounts.length > 0 && (
                                        <div className="account-count-badge">
                                            {platformAccounts.length} connected
                                        </div>
                                    )}
                                    <ChevronDown
                                        size={18}
                                        className={`expand-chevron ${isExpanded ? 'rotated' : ''}`}
                                    />
                                </div>
                            </div>

                            {/* Expanded: Account List */}
                            {isExpanded && (
                                <div className="platform-accounts-panel">
                                    {platformAccounts.length === 0 ? (
                                        <div className="no-account-msg">
                                            <p>No {platform.name} accounts connected yet.</p>
                                        </div>
                                    ) : (
                                        <div className="account-cards-list">
                                            {platformAccounts.map(account => (
                                                <div key={account.id} className="account-card">
                                                    <div className="account-card-avatar">
                                                        <User size={16} />
                                                    </div>
                                                    <div className="account-card-info">
                                                        <div className="account-card-name">
                                                            {getAccountDisplayName(account)}
                                                        </div>
                                                        <div className="account-card-meta">
                                                            <div className="status-dot-live" />
                                                            Connected
                                                            {account.created_at && (
                                                                <span className="account-card-date">
                                                                    · {new Date(account.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <button
                                                        className="account-disconnect-btn"
                                                        onClick={() => disconnectAccount(account)}
                                                        disabled={processingId === account.id}
                                                        title="Disconnect this account"
                                                    >
                                                        {processingId === account.id ? (
                                                            <RefreshCw size={14} className="spin-icon" />
                                                        ) : (
                                                            <Trash2 size={14} />
                                                        )}
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Add Another Account */}
                                    {(platform.supportsMultiple || platformAccounts.length === 0) && (
                                        <button
                                            className="btn-add-account"
                                            onClick={() => connectAccount(platform)}
                                            disabled={isProcessing}
                                        >
                                            {isProcessing ? (
                                                <><RefreshCw size={15} className="spin-icon" /> Connecting...</>
                                            ) : (
                                                <><Plus size={15} /> {platformAccounts.length > 0 ? `Add another ${platform.name} account` : `Connect ${platform.name}`}</>
                                            )}
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default ConnectedAccounts;
