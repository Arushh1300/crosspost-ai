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

            localStorage.setItem('pre_oauth_session', JSON.stringify({
                access_token: originalSession.access_token,
                refresh_token: originalSession.refresh_token,
                user: originalSession.user
            }));

            setProcessingId('youtube-new');

            const redirectTo = `${window.location.origin}/youtube-callback`;
            const scopes = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly';

            const { error } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    scopes: scopes,
                    redirectTo: redirectTo,
                    queryParams: {
                        prompt: 'consent',
                        access_type: 'offline'
                    }
                }
            });

            if (error) throw error;

            // Page will redirect away here
        } catch (error) {
            console.error('YouTube connection error:', error);
            showToast('An unexpected error occurred while connecting YouTube', 'error');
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

            localStorage.setItem('pre_oauth_session', JSON.stringify({
                access_token: originalSession.access_token,
                refresh_token: originalSession.refresh_token,
                user: originalSession.user
            }));

            setProcessingId('facebook-new');
            const redirectTo = `${window.location.origin}/instagram-callback`;

            // Supabase Auth config for Facebook
            const { error } = await supabase.auth.signInWithOAuth({
                provider: "facebook",
                options: {
                    scopes: 'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish',
                    redirectTo: redirectTo
                }
            });

            if (error) throw error;
            // Page will redirect away here
        } catch (error) {
            console.error('Facebook connection error:', error);
            showToast('An unexpected error occurred while connecting Facebook', 'error');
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
