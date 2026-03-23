import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    Plus, Video, Calendar, AlertCircle, CheckCircle2,
    MoreHorizontal, Edit2, Trash2,
    Youtube, Facebook, Linkedin, Instagram, Twitter,
    Eye, Users, Film, ExternalLink, Clock, ArrowRight,
    BarChart3, TrendingUp, Link2, ChevronDown
} from 'lucide-react';
import { PLATFORMS } from '../config/platforms';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useUploadLimit } from '../hooks/useUploadLimit';
import UploadLimitBadge from '../components/UploadLimitBadge';
import './Dashboard.css';

const PLATFORM_COLORS = {
    youtube: '#FF0000',
    instagram: '#E4405F',
    linkedin: '#0A66C2',
    facebook: '#1877F2',
    twitter: '#1DA1F2',
};

const Dashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [loading, setLoading] = useState(true);
    const [accounts, setAccounts] = useState([]);

    // ── Beta Upload Limit ──────────────────────────────────────────────────────
    const uploadLimit = useUploadLimit(user?.id);

    // Account selector
    const [selectedAccountId, setSelectedAccountId] = useState('all');
    const [dropdownOpen, setDropdownOpen] = useState(false);

    // YouTube insights per account
    const [ytInsightsMap, setYtInsightsMap] = useState({});
    const [insightsLoading, setInsightsLoading] = useState(false);

    // Recent uploads from posts table
    const [recentUploads, setRecentUploads] = useState([]);
    const [uploadsLoading, setUploadsLoading] = useState(true);

    // Chart data

    useEffect(() => {
        if (user) {
            fetchDashboardData();
            fetchRecentUploads();
        }
    }, [user]);

    // ---- Supabase Realtime: auto-refresh when new posts are inserted ----
    useEffect(() => {
        if (!user) return;

        const channel = supabase
            .channel('posts-realtime')
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'posts',
                    filter: `user_id=eq.${user.id}`,
                },
                (payload) => {
                    // Prepend the new record to the list so UI updates instantly
                    setRecentUploads(prev => {
                        const newRow = payload.new;
                        // Avoid duplicates if the record is already in the list
                        if (prev.some(p => p.id === newRow.id)) return prev;
                        return [newRow, ...prev].slice(0, 10);
                    });
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'connected_accounts',
                    filter: `user_id=eq.${user.id}`,
                },
                () => {
                    fetchDashboardData();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user]);

    const fetchDashboardData = async () => {
        try {
            const { data, error } = await supabase
                .from('connected_accounts')
                .select('*')
                .eq('user_id', user.id);

            if (error) throw error;
            const fetchedAccounts = data || [];
            setAccounts(fetchedAccounts);

            // Fetch YouTube insights for ALL connected YouTube accounts
            const ytAccounts = fetchedAccounts.filter(a => a.platform === 'youtube');
            if (ytAccounts.length > 0) {
                fetchAllYouTubeInsights(ytAccounts);
            }
        } catch (error) {
            console.error(error);
            showToast('Failed to load dashboard data', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchAllYouTubeInsights = async (ytAccounts) => {
        setInsightsLoading(true);
        const insightsMap = {};

        await Promise.all(
            ytAccounts.map(async (account) => {
                try {
                    const response = await fetch(
                        'https://www.googleapis.com/youtube/v3/channels?part=statistics,snippet&mine=true',
                        { headers: { Authorization: `Bearer ${account.access_token}` } }
                    );

                    if (!response.ok) return;

                    const data = await response.json();
                    if (data.items && data.items.length > 0) {
                        const stats = data.items[0].statistics;
                        const snippet = data.items[0].snippet;
                        insightsMap[account.id] = {
                            subscriberCount: parseInt(stats.subscriberCount || 0),
                            viewCount: parseInt(stats.viewCount || 0),
                            videoCount: parseInt(stats.videoCount || 0),
                            channelTitle: snippet?.title || account.account_name || 'YouTube Channel',
                        };
                    }
                } catch (err) {
                    console.error(`Failed to fetch insights for ${account.id}:`, err);
                }
            })
        );

        setYtInsightsMap(insightsMap);
        setInsightsLoading(false);
    };

    const fetchRecentUploads = async () => {
        const userId = user?.id;
        console.log('[Dashboard] fetchRecentUploads — user.id:', userId);

        if (!userId) {
            console.warn('[Dashboard] fetchRecentUploads: no user, skipping');
            setUploadsLoading(false);
            return;
        }

        try {
            const { data, error } = await supabase
                .from('posts')
                .select('id, user_id, title, video_url, platform, channel_id, channel_name, created_at')
                .eq('user_id', userId)
                .order('created_at', { ascending: false })
                .limit(10);

            console.log('[Dashboard] fetchRecentUploads response:', { data, error });

            if (error) throw error;
            setRecentUploads(data || []);
            console.log(`[Dashboard] fetchRecentUploads: loaded ${(data || []).length} posts`);
        } catch (err) {
            console.error('[Dashboard] Error fetching recent uploads:', err);
        } finally {
            setUploadsLoading(false);
        }
    };


    // ---- Account selector options ----
    const accountOptions = useMemo(() => {
        const options = [{ id: 'all', label: 'All Accounts', platform: null }];
        accounts.forEach(acc => {
            const platformName = acc.platform.charAt(0).toUpperCase() + acc.platform.slice(1);
            const accName = acc.account_name || acc.channel_name || `Account`;
            options.push({
                id: acc.id,
                label: `${platformName} – ${accName}`,
                platform: acc.platform,
            });
        });
        return options;
    }, [accounts]);

    const selectedOption = accountOptions.find(o => o.id === selectedAccountId) || accountOptions[0];

    // ---- Computed analytics ----
    const analytics = useMemo(() => {
        let totalSubs = 0;
        let totalViews = 0;
        let totalVideos = 0;

        if (selectedAccountId === 'all') {
            // Aggregate across all YouTube accounts
            Object.values(ytInsightsMap).forEach(ins => {
                totalSubs += ins.subscriberCount;
                totalViews += ins.viewCount;
                totalVideos += ins.videoCount;
            });
        } else {
            // Specific account
            const ins = ytInsightsMap[selectedAccountId];
            if (ins) {
                totalSubs = ins.subscriberCount;
                totalViews = ins.viewCount;
                totalVideos = ins.videoCount;
            }
        }

        return {
            subscribers: totalSubs,
            views: totalViews,
            videos: totalVideos,
            connectedAccounts: accounts.length,
            totalUploads: recentUploads.length,
        };
    }, [selectedAccountId, ytInsightsMap, accounts, recentUploads]);

    // ---- Filtered uploads ----
    const filteredUploads = useMemo(() => {
        if (selectedAccountId === 'all') return recentUploads;
        return recentUploads.filter(u => u.account_id === selectedAccountId);
    }, [selectedAccountId, recentUploads]);

    // ---- Helpers ----
    const getPlatformIcon = (platform, size = 14) => {
        const props = { size };
        switch (platform?.toLowerCase()) {
            case 'youtube': return <Youtube   {...props} color="#FF0000" />;
            case 'facebook': return <Facebook  {...props} color="#1877F2" />;
            case 'linkedin': return <Linkedin  {...props} color="#0A66C2" />;
            case 'instagram': return <Instagram {...props} color="#E4405F" />;
            case 'twitter': return <Twitter   {...props} color="#1DA1F2" />;
            default: return <Video     {...props} />;
        }
    };

    const formatNumber = (num) => {
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return num.toLocaleString();
    };

    const formatRelativeDate = (dateString) => {
        if (!dateString) return '';
        const now = new Date();
        const date = new Date(dateString);
        const diffMs = now - date;
        const diffMin = Math.floor(diffMs / 60000);
        const diffHrs = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMin < 1) return 'Just now';
        if (diffMin < 60) return `${diffMin}m ago`;
        if (diffHrs < 24) return `${diffHrs}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    const handleDeleteUpload = async (e, id) => {
        e.preventDefault();
        e.stopPropagation();
        const confirmed = window.confirm(
            'Are you sure you want to delete this post?\n\n' +
            '\u26a0\ufe0f This will only remove the record from your dashboard.\n' +
            'Your video will NOT be deleted from YouTube.'
        );
        if (!confirmed) return;
        try {
            const { error } = await supabase.from('posts').delete().eq('id', id);
            if (error) throw error;
            setRecentUploads(prev => prev.filter(u => u.id !== id));
            showToast('Post deleted from dashboard \u2705', 'success');
        } catch (err) {
            console.error('Error deleting upload:', err);
            showToast('Failed to delete post', 'error');
        }
    };

    // Custom tooltip for charts
    const CustomTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;
        return (
            <div className="chart-tooltip">
                <div className="chart-tooltip-label">{label}</div>
                {payload.map((p, i) => (
                    <div key={i} className="chart-tooltip-value" style={{ color: p.color }}>
                        {p.name}: {formatNumber(p.value)}
                    </div>
                ))}
            </div>
        );
    };

    if (loading) {
        return (
            <div className="dashboard-container">
                <div className="dashboard-loading">
                    <div className="loading-spinner" />
                    <span>Loading dashboard...</span>
                </div>
            </div>
        );
    }

    const hasAccounts = accounts.length > 0;

    const renderEmptyState = () => (
        <div className="onboarding-section">
            <div className="onboarding-card">
                <div className="onboarding-icon-wrapper">
                    <div className="onboarding-icon">
                        <Link2 size={32} />
                    </div>
                    <div className="onboarding-glow" />
                </div>
                <h2 className="onboarding-title">Connect Your First Account</h2>
                <p className="onboarding-description">
                    Start by connecting your YouTube account. More platforms like Instagram and Facebook are coming soon.
                </p>
                <div className="onboarding-actions">
                    {PLATFORMS.map(platform => {
                        const Icon = platform.icon;
                        const isComingSoon = platform.status === 'coming_soon';

                        if (isComingSoon) {
                            return (
                                <button
                                    key={platform.id}
                                    className="onboarding-btn coming-soon"
                                    disabled
                                    title={`${platform.name} — coming soon`}
                                >
                                    <Icon size={18} />
                                    {platform.name}
                                    <span className="onboarding-coming-soon-badge">Soon</span>
                                </button>
                            );
                        }

                        return (
                            <button
                                key={platform.id}
                                className={`onboarding-btn ${platform.id}`}
                                onClick={() => navigate('/dashboard/accounts')}
                            >
                                <Icon size={20} />
                                Connect {platform.name}
                            </button>
                        );
                    })}
                </div>
                <div className="onboarding-secondary">
                    <Link to="/dashboard/accounts" className="onboarding-link">
                        View all platforms <ArrowRight size={14} />
                    </Link>
                </div>
            </div>

            {/* What you can do once connected */}
            <div className="onboarding-features grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 mt-8">
                <div className="onboarding-feature-card">
                    <div className="feature-icon-mini"><BarChart3 size={20} /></div>
                    <h3>Unified Analytics</h3>
                    <p>Track subscribers, views, and engagement across all platforms in one place.</p>
                </div>
                <div className="onboarding-feature-card">
                    <div className="feature-icon-mini"><Video size={20} /></div>
                    <h3>Cross-Post Videos</h3>
                    <p>Upload once and publish to YouTube, Instagram, LinkedIn, and Facebook simultaneously.</p>
                </div>
                <div className="onboarding-feature-card">
                    <div className="feature-icon-mini"><TrendingUp size={20} /></div>
                    <h3>Growth Insights</h3>
                    <p>Monitor subscriber growth, view trends, and platform performance over time.</p>
                </div>
            </div>
        </div>
    );

    const renderConnectedAccounts = (accs) => (
        <div className="connected-channels-wrapper grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {accs.map(acc => (
                <div key={acc.id} className="channel-card glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    {acc.channel_thumbnail ? (
                        <img src={acc.channel_thumbnail} alt={acc.channel_name || acc.account_name} style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }} />
                    ) : (
                        <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--bg-card)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {getPlatformIcon(acc.platform, 24)}
                        </div>
                    )}
                    <div>
                        <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-light)' }}>{acc.channel_name || acc.account_name || 'Channel'}</h3>
                        <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--text-faint)', textTransform: 'capitalize' }}>
                            {acc.platform} Connected
                        </p>
                    </div>
                </div>
            ))}
        </div>
    );

    return (
        <div className="dashboard-container px-2 sm:px-4 md:px-6 lg:px-8 max-w-7xl mx-auto w-full">
            {/* Header — always shown */}
            <div className="dashboard-header flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sm:gap-0 mb-6 sm:mb-8">
                <div className="dashboard-header-text">
                    <h1>Dashboard</h1>
                    <p>{hasAccounts ? 'Overview of your content performance' : 'Welcome to Crosspost AI'}</p>
                </div>
                <div className="dashboard-header-actions">
                    {hasAccounts && (
                        <div className="flex flex-col sm:flex-row w-full sm:w-auto gap-3 items-stretch sm:items-center">
                            {/* Account Selector */}
                            <div className="account-selector-wrapper">
                                <button
                                    className="account-selector-btn"
                                    onClick={() => setDropdownOpen(!dropdownOpen)}
                                >
                                    {selectedOption.platform && getPlatformIcon(selectedOption.platform, 16)}
                                    <span>{selectedOption.label}</span>
                                    <ChevronDown size={14} className={`selector-chevron ${dropdownOpen ? 'open' : ''}`} />
                                </button>
                                {dropdownOpen && (
                                    <>
                                        <div className="selector-backdrop" onClick={() => setDropdownOpen(false)} />
                                        <div className="account-selector-dropdown">
                                            {accountOptions.map(opt => (
                                                <button
                                                    key={opt.id}
                                                    className={`selector-option ${selectedAccountId === opt.id ? 'active' : ''}`}
                                                    onClick={() => {
                                                        setSelectedAccountId(opt.id);
                                                        setDropdownOpen(false);
                                                    }}
                                                >
                                                    {opt.platform && getPlatformIcon(opt.platform, 14)}
                                                    <span>{opt.label}</span>
                                                    {selectedAccountId === opt.id && <CheckCircle2 size={14} className="check-icon" />}
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>

                            {/* Upload Limit Badge */}
                            <UploadLimitBadge
                                uploadsLeft    ={uploadLimit.uploadsLeft}
                                uploadsLimit   ={uploadLimit.uploadsLimit}
                                percentUsed    ={uploadLimit.percentUsed}
                                isLimitReached ={uploadLimit.isLimitReached}
                                isLastUpload   ={uploadLimit.isLastUpload}
                                loading        ={uploadLimit.loading}
                            />

                            <div
                                title={uploadLimit.isLimitReached ? 'Beta limit reached — all uploads used' : undefined}
                                style={{ position: 'relative' }}
                                className="w-full sm:w-auto"
                            >
                                <Link
                                    to={uploadLimit.isLimitReached ? '#' : '/dashboard/upload'}
                                    className="w-full sm:w-auto"
                                    onClick={uploadLimit.isLimitReached ? (e) => e.preventDefault() : undefined}
                                    tabIndex={uploadLimit.isLimitReached ? -1 : undefined}
                                >
                                    <button
                                        className="btn-primary-dash w-full sm:w-auto justify-center"
                                        disabled={uploadLimit.isLimitReached}
                                        style={uploadLimit.isLimitReached ? { opacity: 0.45, cursor: 'not-allowed', pointerEvents: 'none' } : {}}
                                    >
                                        <Plus size={18} />
                                        Upload Video
                                    </button>
                                </Link>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ========== CONDITIONAL RENDERING FOR BODY ========== */}
            {accounts.length > 0 ? (
                <>
                    {/* Render Linked Account Cards */}
                    {renderConnectedAccounts(accounts)}

                    {/* Analytics Summary Cards — each card is a shortcut to /dashboard/analytics */}
                    <div className="analytics-cards-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-6">
                        <div
                            className="analytics-card analytics-card-clickable"
                            onClick={() => navigate('/dashboard/analytics')}
                            title="View Analytics"
                            role="button"
                            tabIndex={0}
                            onKeyDown={e => e.key === 'Enter' && navigate('/dashboard/analytics')}
                        >
                            <div className="analytics-card-header">
                                <span className="analytics-card-label">Total Subscribers</span>
                                <div className="analytics-card-icon subscribers">
                                    <Users size={18} />
                                </div>
                            </div>
                            <div className="analytics-card-value">
                                {insightsLoading ? <div className="value-shimmer" /> : formatNumber(analytics.subscribers)}
                            </div>
                            {analytics.subscribers > 0 ? (
                                <div className="analytics-card-trend neutral">
                                    <Users size={12} /> Across {accounts.filter(a => a.platform === 'youtube').length || 0} channel(s)
                                </div>
                            ) : (
                                <div className="analytics-card-trend neutral">
                                    <BarChart3 size={12} /> No data yet
                                </div>
                            )}
                        </div>

                        <div
                            className="analytics-card analytics-card-clickable"
                            onClick={() => navigate('/dashboard/analytics')}
                            title="View Analytics"
                            role="button"
                            tabIndex={0}
                            onKeyDown={e => e.key === 'Enter' && navigate('/dashboard/analytics')}
                        >
                            <div className="analytics-card-header">
                                <span className="analytics-card-label">Total Views</span>
                                <div className="analytics-card-icon views">
                                    <Eye size={18} />
                                </div>
                            </div>
                            <div className="analytics-card-value">
                                {insightsLoading ? <div className="value-shimmer" /> : formatNumber(analytics.views)}
                            </div>
                            {analytics.views > 0 ? (
                                <div className="analytics-card-trend neutral">
                                    <Eye size={12} /> Lifetime views
                                </div>
                            ) : (
                                <div className="analytics-card-trend neutral">
                                    <BarChart3 size={12} /> No data yet
                                </div>
                            )}
                        </div>

                        <div
                            className="analytics-card analytics-card-clickable"
                            onClick={() => navigate('/dashboard/analytics')}
                            title="View Analytics"
                            role="button"
                            tabIndex={0}
                            onKeyDown={e => e.key === 'Enter' && navigate('/dashboard/analytics')}
                        >
                            <div className="analytics-card-header">
                                <span className="analytics-card-label">Total Videos</span>
                                <div className="analytics-card-icon videos">
                                    <Film size={18} />
                                </div>
                            </div>
                            <div className="analytics-card-value">
                                {insightsLoading ? <div className="value-shimmer" /> : formatNumber(analytics.videos)}
                            </div>
                            <div className="analytics-card-trend neutral">
                                <BarChart3 size={12} /> {recentUploads.length} recent uploads
                            </div>
                        </div>

                        <div
                            className="analytics-card analytics-card-clickable"
                            onClick={() => navigate('/dashboard/accounts')}
                            title="Manage Accounts"
                            role="button"
                            tabIndex={0}
                            onKeyDown={e => e.key === 'Enter' && navigate('/dashboard/accounts')}
                        >
                            <div className="analytics-card-header">
                                <span className="analytics-card-label">Connected Accounts</span>
                                <div className="analytics-card-icon accounts">
                                    <Link2 size={18} />
                                </div>
                            </div>
                            <div className="analytics-card-value">{analytics.connectedAccounts}</div>
                            <div className="analytics-card-platforms">
                                {['youtube', 'instagram', 'linkedin', 'facebook'].map(p => {
                                    const count = accounts.filter(a => a.platform === p).length;
                                    return count > 0 ? (
                                        <span key={p} className="platform-mini-badge" title={`${count} ${p} account(s)`}>
                                            {getPlatformIcon(p, 12)}
                                        </span>
                                    ) : null;
                                })}
                            </div>
                        </div>
                    </div>



                    {/* Connected Accounts Widget */}
                    <div className="dashboard-bottom-row">
                        <div className="widget-card">
                            <div className="widget-title">
                                Connected Accounts
                                <Link to="/dashboard/accounts" style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--primary)', textDecoration: 'none' }}>MANAGE</Link>
                            </div>
                            <div className="account-list">
                                {PLATFORMS.map(platform => {
                                    const platformAccts = accounts.filter(a => a.platform === platform.id);
                                    const isConnected = platformAccts.length > 0;
                                    const isComingSoon = platform.status === 'coming_soon';
                                    return (
                                        <div key={platform.id} className="account-row">
                                            <div className="account-info">
                                                {getPlatformIcon(platform.id)}
                                                <span style={{ textTransform: 'capitalize' }}>{platform.name}</span>
                                                {platformAccts.length > 1 && (
                                                    <span className="account-count-badge">{platformAccts.length}</span>
                                                )}
                                                {isComingSoon && !isConnected && (
                                                    <span className="widget-coming-soon-pill">Soon</span>
                                                )}
                                            </div>
                                            <div className={`status-dot ${isConnected ? 'dot-on' : 'dot-off'}`} />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </>
            ) : (
                renderEmptyState()
            )}

            {/* ===== RECENT UPLOADS — always visible regardless of account status ===== */}
            <div className="uploads-section" style={{ marginTop: accounts.length > 0 ? '0' : '2rem' }}>
                <div className="uploads-section-header flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div className="uploads-section-title">
                        <Film size={18} />
                        <span>Recent Uploads</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <button
                            className="analytics-shortcut-btn"
                            onClick={() => navigate('/dashboard/analytics')}
                            title="Open Analytics"
                        >
                            <BarChart3 size={13} />
                            View Analytics
                            <ArrowRight size={12} />
                        </button>
                        <Link to="/dashboard/posts" className="uploads-see-all">
                            All Posts <ArrowRight size={14} />
                        </Link>
                    </div>
                </div>

                {uploadsLoading ? (
                    <div className="uploads-table-loading">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="upload-row-shimmer" />
                        ))}
                    </div>
                ) : filteredUploads.length === 0 ? (
                    <div className="uploads-empty">
                        <div className="uploads-empty-icon"><Video size={28} /></div>
                        <p>No uploads yet</p>
                        <Link to="/dashboard/upload">
                            <button className="btn-primary-dash" style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}>
                                Upload Your First Video
                            </button>
                        </Link>
                    </div>
                ) : (
                    <div className="uploads-table-wrapper w-full overflow-x-auto">
                        <table className="uploads-table min-w-[600px] w-full">
                            <thead>
                                <tr>
                                    <th>Title</th>
                                    <th>Platform</th>
                                    <th>Upload Date</th>
                                    <th className="th-actions">Link</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredUploads.map(upload => (
                                    <tr key={upload.id}>
                                        <td>
                                            <div className="table-title">{upload.title || 'Untitled'}</div>
                                        </td>
                                        <td>
                                            <div className="table-platform">
                                                {getPlatformIcon(upload.platform, 14)}
                                                <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
                                                    <span>
                                                        {upload.platform
                                                            ? upload.platform.charAt(0).toUpperCase() + upload.platform.slice(1)
                                                            : '—'}
                                                    </span>
                                                    {upload.channel_name && (
                                                        <span style={{
                                                            fontSize: '0.72rem',
                                                            color: 'var(--text-faint)',
                                                            marginTop: '1px',
                                                            fontWeight: 400,
                                                            maxWidth: '130px',
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                            whiteSpace: 'nowrap',
                                                        }}>
                                                            {upload.channel_name}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <span className="table-date">
                                                {formatRelativeDate(upload.created_at)}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="table-actions">
                                                {upload.video_url && (
                                                    <a
                                                        href={upload.video_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="table-link-btn"
                                                        title="Open video"
                                                    >
                                                        <ExternalLink size={14} />
                                                    </a>
                                                )}
                                                <button
                                                    className="table-delete-btn"
                                                    onClick={(e) => handleDeleteUpload(e, upload.id)}
                                                    title="Remove from dashboard only (video stays on YouTube)"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Dashboard;
