import React, { useState, useEffect, useMemo } from 'react';
import {
    BarChart3, TrendingUp, Eye, Users, Film, ThumbsUp,
    Youtube, Facebook, Linkedin, Instagram,
    ChevronDown, User, Layers
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import './Analytics.css';

const PLATFORM_CONFIG = {
    youtube: { label: 'YouTube', icon: Youtube, color: '#FF0000' },
    instagram: { label: 'Instagram', icon: Instagram, color: '#E4405F' },
    linkedin: { label: 'LinkedIn', icon: Linkedin, color: '#0A66C2' },
    facebook: { label: 'Facebook', icon: Facebook, color: '#1877F2' },
};

const Analytics = () => {
    const { user } = useAuth();
    const [connectedAccounts, setConnectedAccounts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [postsCount, setPostsCount] = useState(0);

    // Per-account YouTube stats: { [accountId]: { subscriberCount, viewCount, videoCount, channelTitle } }
    const [youtubeStatsMap, setYoutubeStatsMap] = useState({});
    const [statsLoading, setStatsLoading] = useState(false);

    // Account selector
    const [selectedAccountId, setSelectedAccountId] = useState('all'); // 'all' or specific account id
    const [dropdownOpen, setDropdownOpen] = useState(false);

    useEffect(() => {
        if (user) loadAnalyticsData();
    }, [user]);

    const loadAnalyticsData = async () => {
        try {
            const [accountsResult, postsResult] = await Promise.all([
                supabase.from('connected_accounts').select('*').eq('user_id', user.id).order('created_at', { ascending: true }),
                supabase.from('posts').select('id', { count: 'exact' }).eq('user_id', user.id),
            ]);

            if (!accountsResult.error) {
                const accts = accountsResult.data || [];
                setConnectedAccounts(accts);

                // Fetch YouTube stats for ALL YouTube accounts
                const ytAccounts = accts.filter(a => a.platform === 'youtube' && a.access_token);
                if (ytAccounts.length > 0) {
                    setStatsLoading(true);
                    await fetchAllYouTubeStats(ytAccounts);
                    setStatsLoading(false);
                }
            }

            if (!postsResult.error) {
                setPostsCount(postsResult.count || 0);
            }
        } catch (err) {
            console.error('Error loading analytics:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchAllYouTubeStats = async (ytAccounts) => {
        const statsMap = {};

        await Promise.all(
            ytAccounts.map(async (account) => {
                try {
                    const response = await fetch(
                        'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
                        { headers: { Authorization: `Bearer ${account.access_token}` } }
                    );

                    if (!response.ok) {
                        statsMap[account.id] = { error: response.status === 401 ? 'Token expired' : 'Failed to load' };
                        return;
                    }

                    const data = await response.json();
                    if (data.items && data.items.length > 0) {
                        const item = data.items[0];
                        statsMap[account.id] = {
                            subscriberCount: item.statistics.subscriberCount,
                            viewCount: item.statistics.viewCount,
                            videoCount: item.statistics.videoCount,
                            channelTitle: item.snippet?.title || account.account_name,
                        };
                    } else {
                        statsMap[account.id] = { error: 'No channel found' };
                    }
                } catch (err) {
                    console.error(`YouTube stats error for account ${account.id}:`, err);
                    statsMap[account.id] = { error: 'Network error' };
                }
            })
        );

        setYoutubeStatsMap(statsMap);
    };

    const formatNumber = (num) => {
        if (!num) return '0';
        const n = Number(num);
        if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
        if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
        return n.toLocaleString();
    };

    // Compute combined YouTube stats across all accounts
    const combinedYouTubeStats = useMemo(() => {
        const entries = Object.values(youtubeStatsMap).filter(s => !s.error);
        if (entries.length === 0) return null;

        return {
            subscriberCount: entries.reduce((sum, s) => sum + Number(s.subscriberCount || 0), 0),
            viewCount: entries.reduce((sum, s) => sum + Number(s.viewCount || 0), 0),
            videoCount: entries.reduce((sum, s) => sum + Number(s.videoCount || 0), 0),
        };
    }, [youtubeStatsMap]);

    // Get stats based on selected filter
    const getDisplayStats = () => {
        if (selectedAccountId === 'all') {
            return combinedYouTubeStats;
        }
        const stats = youtubeStatsMap[selectedAccountId];
        if (!stats || stats.error) return null;
        return stats;
    };

    const displayStats = getDisplayStats();

    const getAccountDisplayName = (account) => {
        const stats = youtubeStatsMap[account.id];
        if (stats?.channelTitle) return stats.channelTitle;
        return account.account_name || account.channel_name || `Account #${account.id?.slice(-4)}`;
    };

    // Build dropdown options
    const dropdownOptions = useMemo(() => {
        const options = [
            { id: 'all', label: 'All Accounts', icon: Layers, subtitle: `${connectedAccounts.length} accounts` }
        ];
        connectedAccounts.forEach(account => {
            const platformCfg = PLATFORM_CONFIG[account.platform];
            options.push({
                id: account.id,
                label: getAccountDisplayName(account),
                icon: platformCfg?.icon || User,
                color: platformCfg?.color,
                subtitle: platformCfg?.label || account.platform,
                platform: account.platform,
            });
        });
        return options;
    }, [connectedAccounts, youtubeStatsMap]);

    const selectedOption = dropdownOptions.find(o => o.id === selectedAccountId) || dropdownOptions[0];

    // Build per-account analytics cards
    const accountAnalyticsCards = useMemo(() => {
        if (selectedAccountId !== 'all') {
            // Show only the selected account
            const account = connectedAccounts.find(a => a.id === selectedAccountId);
            if (!account) return [];

            const stats = youtubeStatsMap[account.id];
            const platformCfg = PLATFORM_CONFIG[account.platform];

            return [{
                id: account.id,
                label: getAccountDisplayName(account),
                platform: account.platform,
                icon: platformCfg?.icon || User,
                color: platformCfg?.color || '#888',
                connected: true,
                stats: stats && !stats.error ? [
                    { label: 'Subscribers', value: formatNumber(stats.subscriberCount), icon: Users },
                    { label: 'Total Views', value: formatNumber(stats.viewCount), icon: Eye },
                    { label: 'Videos', value: formatNumber(stats.videoCount), icon: Film },
                ] : null,
                error: stats?.error || null,
            }];
        }

        // Show all accounts grouped
        return connectedAccounts.map(account => {
            const platformCfg = PLATFORM_CONFIG[account.platform];
            const stats = youtubeStatsMap[account.id];

            return {
                id: account.id,
                label: getAccountDisplayName(account),
                platform: account.platform,
                icon: platformCfg?.icon || User,
                color: platformCfg?.color || '#888',
                connected: true,
                stats: (account.platform === 'youtube' && stats && !stats.error) ? [
                    { label: 'Subscribers', value: formatNumber(stats.subscriberCount), icon: Users },
                    { label: 'Total Views', value: formatNumber(stats.viewCount), icon: Eye },
                    { label: 'Videos', value: formatNumber(stats.videoCount), icon: Film },
                ] : null,
                error: stats?.error || null,
            };
        });
    }, [connectedAccounts, selectedAccountId, youtubeStatsMap]);

    if (loading) {
        return (
            <div className="analytics-wrapper">
                <div className="analytics-loading">Loading analytics...</div>
            </div>
        );
    }

    return (
        <div className="analytics-wrapper">
            {/* Header with Account Selector */}
            <div className="analytics-header">
                <div className="analytics-header-left">
                    <h1>Analytics</h1>
                    <p>Track the performance of your content across all accounts.</p>
                </div>

                {/* Account Selector Dropdown */}
                <div className="account-selector">
                    <button
                        className="account-selector-trigger"
                        onClick={() => setDropdownOpen(!dropdownOpen)}
                    >
                        <div className="selector-trigger-content">
                            {selectedOption.color && (
                                <div className="selector-dot" style={{ background: selectedOption.color }} />
                            )}
                            {!selectedOption.color && selectedOption.id === 'all' && (
                                <Layers size={14} />
                            )}
                            <span className="selector-label">{selectedOption.label}</span>
                        </div>
                        <ChevronDown size={14} className={`selector-chevron ${dropdownOpen ? 'open' : ''}`} />
                    </button>

                    {dropdownOpen && (
                        <>
                            <div className="selector-overlay" onClick={() => setDropdownOpen(false)} />
                            <div className="account-selector-dropdown">
                                {dropdownOptions.map(option => {
                                    const Icon = option.icon;
                                    return (
                                        <button
                                            key={option.id}
                                            className={`selector-option ${selectedAccountId === option.id ? 'active' : ''}`}
                                            onClick={() => {
                                                setSelectedAccountId(option.id);
                                                setDropdownOpen(false);
                                            }}
                                        >
                                            <div className="selector-option-icon" style={{ color: option.color }}>
                                                <Icon size={16} />
                                            </div>
                                            <div className="selector-option-info">
                                                <div className="selector-option-label">{option.label}</div>
                                                <div className="selector-option-subtitle">{option.subtitle}</div>
                                            </div>
                                            {selectedAccountId === option.id && (
                                                <div className="selector-option-check">✓</div>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Overview Cards — aggregate or per-account */}
            <div className="overview-grid">
                <div className="overview-card">
                    <div className="overview-card-header">
                        <span className="overview-card-label">Total Posts</span>
                        <div className="overview-card-icon"><Film size={18} /></div>
                    </div>
                    <div className="overview-card-value">{postsCount}</div>
                </div>
                <div className="overview-card">
                    <div className="overview-card-header">
                        <span className="overview-card-label">Accounts Connected</span>
                        <div className="overview-card-icon"><BarChart3 size={18} /></div>
                    </div>
                    <div className="overview-card-value">{connectedAccounts.length}</div>
                </div>
                <div className="overview-card">
                    <div className="overview-card-header">
                        <span className="overview-card-label">
                            {selectedAccountId === 'all' ? 'Combined Views' : 'Total Views'}
                        </span>
                        <div className="overview-card-icon"><Eye size={18} /></div>
                    </div>
                    <div className="overview-card-value">
                        {displayStats ? formatNumber(displayStats.viewCount) : '—'}
                    </div>
                    {selectedAccountId === 'all' && combinedYouTubeStats && Object.keys(youtubeStatsMap).length > 1 && (
                        <div className="overview-card-note">
                            Across {Object.values(youtubeStatsMap).filter(s => !s.error).length} YouTube channels
                        </div>
                    )}
                </div>
                <div className="overview-card">
                    <div className="overview-card-header">
                        <span className="overview-card-label">
                            {selectedAccountId === 'all' ? 'Total Subscribers' : 'Subscribers'}
                        </span>
                        <div className="overview-card-icon"><Users size={18} /></div>
                    </div>
                    <div className="overview-card-value">
                        {displayStats ? formatNumber(displayStats.subscriberCount) : '—'}
                    </div>
                </div>
            </div>

            {/* Account-Level Performance */}
            <div className="platform-analytics-section">
                <div className="section-title-analytics">
                    <TrendingUp size={16} />
                    {selectedAccountId === 'all' ? 'Account Performance' : 'Account Details'}
                </div>

                {accountAnalyticsCards.length === 0 ? (
                    <div className="analytics-empty-state">
                        <User size={28} />
                        <p>Connect accounts to see performance metrics.</p>
                    </div>
                ) : (
                    <div className="platform-analytics-grid">
                        {accountAnalyticsCards.map(card => {
                            const Icon = card.icon;
                            return (
                                <div key={card.id} className="platform-analytics-card">
                                    <div className="pa-card-header">
                                        <div className="pa-card-icon" style={{ color: card.color }}>
                                            <Icon size={22} />
                                        </div>
                                        <div className="pa-card-title-block">
                                            <div className="pa-card-title">{card.label}</div>
                                            <div className="pa-card-platform-label">
                                                {PLATFORM_CONFIG[card.platform]?.label || card.platform}
                                            </div>
                                        </div>
                                        <div className="pa-card-status connected">
                                            Connected
                                        </div>
                                    </div>

                                    {statsLoading ? (
                                        <div className="pa-card-loading">
                                            <div className="shimmer-line" />
                                            <div className="shimmer-line short" />
                                        </div>
                                    ) : card.stats ? (
                                        <div className="pa-card-stats">
                                            {card.stats.map((s, i) => {
                                                const StatIcon = s.icon;
                                                return (
                                                    <div key={i} className="pa-stat">
                                                        <div className="pa-stat-icon-box">
                                                            <StatIcon size={14} />
                                                        </div>
                                                        <span className="pa-stat-value">{s.value}</span>
                                                        <span className="pa-stat-label">{s.label}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : card.error ? (
                                        <div className="pa-card-error">
                                            {card.error === 'Token expired'
                                                ? 'Token expired — reconnect this account.'
                                                : `Unable to load stats: ${card.error}`}
                                        </div>
                                    ) : (
                                        <div className="pa-card-empty">
                                            Analytics will appear here once you start posting.
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Analytics;
