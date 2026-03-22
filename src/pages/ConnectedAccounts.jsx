import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
    Plus, Trash2, User, ChevronDown, Shield, RefreshCw, Clock
} from 'lucide-react';
import { PLATFORMS } from '../config/platforms';
import './ConnectedAccounts.css';

// PLATFORMS is imported from src/config/platforms.js — the single source of truth.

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
        return () => {
            if (popupIntervalRef.current) clearInterval(popupIntervalRef.current);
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
        if (account.platform === 'instagram' && account.instagram_username) {
            return `@${account.instagram_username}`;
        }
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
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                showToast('You must be logged in to connect YouTube', 'error');
                return;
            }

            setProcessingId('youtube-new');

            // ── Build direct Google OAuth URL ──────────────────────────────────
            // This uses OUR Google Cloud Console credentials — completely separate
            // from Supabase Auth. This will NOT affect the logged-in user session.
            const redirectUri = `${window.location.origin}/youtube-callback`;

            const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
            if (!GOOGLE_CLIENT_ID) {
                throw new Error('VITE_GOOGLE_CLIENT_ID is not set in your .env file');
            }

            const params = new URLSearchParams({
                client_id:     GOOGLE_CLIENT_ID,
                redirect_uri:  redirectUri,
                response_type: 'code',
                scope: [
                    'https://www.googleapis.com/auth/youtube.upload',
                    'https://www.googleapis.com/auth/youtube.readonly',
                    'https://www.googleapis.com/auth/youtube',
                    'openid',
                    'email',
                    'profile',
                ].join(' '),
                access_type: 'offline',    // ensures we get a refresh_token
                prompt:      'consent',    // always show consent screen → refresh_token guaranteed
                state:       session.user.id,  // pass user_id through the redirect
            });

            const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
            console.log('[ConnectedAccounts] Redirecting to Google OAuth:', redirectUri);

            // Redirect to Google — YouTubeCallback.jsx handles the response
            // The Supabase session is NOT affected by this redirect.
            window.location.href = googleAuthUrl;

        } catch (error) {
            console.error('[ConnectedAccounts] YouTube connection error:', error);
            showToast(error.message || 'Failed to start YouTube connection', 'error');
            setProcessingId(null);
        }
    };


    const connectFacebook = async () => {
        try {
            const { data: { session: originalSession } } = await supabase.auth.getSession();
            if (!originalSession) {
                showToast('You must be logged in to connect Facebook / Instagram', 'error');
                return;
            }

            // Store session so we can restore it after the OAuth redirect
            localStorage.setItem('pre_oauth_session', JSON.stringify({
                access_token: originalSession.access_token,
                refresh_token: originalSession.refresh_token,
                user: originalSession.user
            }));

            setProcessingId('facebook-new');

            // Redirect directly to the Meta OAuth dialog
            const FB_APP_ID = '3472753119557488';
            const REDIRECT_URI = window.location.origin + '/auth/facebook/callback';
            const SCOPES = 'pages_show_list,pages_read_engagement';

            const oauthUrl = `https://www.facebook.com/v19.0/dialog/oauth?client_id=${FB_APP_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&scope=${encodeURIComponent(SCOPES)}&response_type=code`;

            window.location.href = oauthUrl;

        } catch (error) {
            console.error('Facebook connection error:', error);
            showToast('An unexpected error occurred while connecting Facebook / Instagram', 'error');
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
                    const isComingSoon = platform.status === 'coming_soon';
                    const platformAccounts = getAccountsForPlatform(platform.id);
                    const isExpanded = !isComingSoon && (expandedPlatform === platform.id || platformAccounts.length > 0);
                    const Icon = platform.icon;
                    const isProcessing = processingId === platform.id || processingId === `${platform.id}-new` || (processingId === 'youtube-new' && platform.id === 'youtube');

                    return (
                        <div
                            key={platform.id}
                            className={`platform-section${isComingSoon ? ' platform-section--coming-soon' : ''}`}
                        >
                            {/* Platform Header */}
                            <div
                                className={`platform-header ${isExpanded ? 'expanded' : ''}${isComingSoon ? ' platform-header--coming-soon' : ''}`}
                                onClick={() => !isComingSoon && togglePlatformExpand(platform.id)}
                                style={isComingSoon ? { cursor: 'default' } : {}}
                            >
                                <div className="platform-header-left">
                                    <div
                                        className="platform-icon-circle"
                                        style={{ '--p-color': isComingSoon ? 'var(--text-faint)' : platform.color }}
                                    >
                                        <Icon size={20} />
                                    </div>
                                    <div className="platform-header-info">
                                        <h3>
                                            {platform.name}
                                            {!isComingSoon && platform.supportsMultiple && (
                                                <span className="multi-badge">Multi-account</span>
                                            )}
                                        </h3>
                                        <p>{platform.description}</p>
                                    </div>
                                </div>
                                <div className="platform-header-right">
                                    {!isComingSoon && platformAccounts.length > 0 && (
                                        <div className="account-count-badge">
                                            {platformAccounts.length} connected
                                        </div>
                                    )}
                                    {isComingSoon ? (
                                        <button className="btn-coming-soon" disabled>
                                            <Clock size={13} />
                                            Coming Soon
                                            <span className="coming-soon-badge">Soon</span>
                                        </button>
                                    ) : (
                                        <ChevronDown
                                            size={18}
                                            className={`expand-chevron ${isExpanded ? 'rotated' : ''}`}
                                        />
                                    )}
                                </div>
                            </div>

                            {/* Expanded: Account List (active platforms only) */}
                            {!isComingSoon && isExpanded && (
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
                                                        {account.platform === 'instagram' && account.account_name && account.instagram_username && (
                                                            <div style={{ fontSize: '0.72rem', color: 'var(--text-faint)', marginBottom: '2px' }}>
                                                                via {account.account_name}
                                                            </div>
                                                        )}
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

                                    {/* Add / Connect button */}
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
