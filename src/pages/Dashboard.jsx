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
import {
    ResponsiveContainer, AreaChart, Area,
    BarChart, Bar,
    XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import './Dashboard.css';

// Mock chart data generators (replace with real API data later)
const generateViewsData = () => {
    const data = [];
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        data.push({
            date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            views: Math.floor(Math.random() * 4000) + 500,
        });
    }
    return data;
};

const generateSubscriberData = () => {
    const data = [];
    const now = new Date();
    let subs = 1200;
    for (let i = 29; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        subs += Math.floor(Math.random() * 80) - 10;
        data.push({
            date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            subscribers: subs,
        });
    }
    return data;
};

const platformPerformanceData = [
    { platform: 'YouTube', views: 12400, engagement: 8.2 },
    { platform: 'Instagram', views: 5800, engagement: 12.1 },
    { platform: 'LinkedIn', views: 2300, engagement: 6.4 },
    { platform: 'Facebook', views: 3100, engagement: 4.8 },
];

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
    const viewsData = useMemo(() => generateViewsData(), []);
    const subscriberData = useMemo(() => generateSubscriberData(), []);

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
        try {
            const { data, error } = await supabase
                .from('posts')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(10);

            if (error) throw error;
            setRecentUploads(data || []);
        } catch (err) {
            console.error('Error fetching recent uploads:', err);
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
        if (window.confirm('Remove this upload record?')) {
            try {
                const { error } = await supabase.from('posts').delete().eq('id', id);
                if (error) throw error;
                setRecentUploads(prev => prev.filter(u => u.id !== id));
                showToast('Upload record removed', 'success');
            } catch (err) {
                console.error('Error deleting upload:', err);
                showToast('Failed to delete upload', 'error');
            }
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
    const hasAnalyticsData = Object.keys(ytInsightsMap).length > 0;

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
        <div className="flex items-center gap-3 overflow-x-auto pb-2 mb-8 custom-scrollbar scroll-smooth">
            {/* All Accounts Pill */}
            <button
                onClick={() => setSelectedAccountId('all')}
                className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium whitespace-nowrap transition-all duration-200 ease-in-out hover:scale-[1.03] active:scale-[0.98] ${
                    selectedAccountId === 'all'
                        ? 'bg-white/10 border-white/20 text-white shadow-[0_0_15px_rgba(255,255,255,0.05)]'
                        : 'bg-transparent border-gray-800 text-gray-400 hover:bg-white/5 hover:border-gray-700 hover:text-gray-200'
                }`}
            >
                <Users size={16} />
                <span>All Accounts</span>
            </button>

            {/* Individual Account Pills */}
            {accs.map(acc => {
                const isSelected = selectedAccountId === acc.id;
                return (
                    <button
                        key={acc.id}
                        onClick={() => setSelectedAccountId(acc.id)}
                        className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium whitespace-nowrap transition-all duration-200 ease-in-out hover:scale-[1.03] active:scale-[0.98] ${
                            isSelected
                                ? 'bg-white/10 border-white/20 text-white shadow-[0_0_15px_rgba(255,255,255,0.05)]'
                                : 'bg-transparent border-gray-800 text-gray-400 hover:bg-white/5 hover:border-gray-700 hover:text-gray-200'
                        }`}
                    >
                        {acc.channel_thumbnail ? (
                            <img src={acc.channel_thumbnail} alt="" className="w-6 h-6 rounded-full object-cover border border-white/10" />
                        ) : (
                            <div className="w-6 h-6 rounded-full bg-gray-800 flex items-center justify-center">
                                {getPlatformIcon(acc.platform, 14)}
                            </div>
                        )}
                        <span>{acc.channel_name || acc.account_name || 'Channel'}</span>
                    </button>
                );
            })}

            {/* Add Channel Pill */}
            <Link to="/dashboard/accounts" className="flex-shrink-0 ml-1">
                <button className="flex items-center gap-2 px-4 py-2 rounded-full border border-dashed border-gray-700 text-sm font-medium text-gray-400 whitespace-nowrap transition-all duration-200 ease-in-out hover:bg-white/5 hover:border-white/30 hover:text-white hover:scale-[1.03] active:scale-[0.98]">
                    <Plus size={16} />
                    <span>Add Channel</span>
                </button>
            </Link>
        </div>
    );

    return (
        <div className="dashboard-container px-6 lg:px-8 py-6 max-w-7xl mx-auto w-full space-y-6">
            {/* Header */}
            <div className="dashboard-header flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="dashboard-header-text">
                    <h1 className="text-2xl font-semibold text-white tracking-tight">Dashboard</h1>
                    <p className="text-gray-400 mt-1 text-sm">{hasAccounts ? 'Performance overview across your channels' : 'Welcome to Crosspost AI'}</p>
                </div>
                <div className="dashboard-header-actions">
                    {hasAccounts && (
                        <Link to="/dashboard/upload">
                            <button className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-5 py-2.5 rounded-xl font-semibold transition-all duration-200 shadow-lg shadow-blue-900/20 hover:scale-[1.03] active:scale-[0.98] hover:shadow-blue-500/20">
                                <Plus size={20} />
                                <span>Upload Video</span>
                            </button>
                        </Link>
                    )}
                </div>
            </div>

            {hasAccounts ? (
                <>
                    {/* Channel Selector */}
                    {renderConnectedAccounts(accounts)}

                    {/* Stats Cards Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        <div className="bg-[#0f172a] border border-gray-800 rounded-2xl p-5 hover:border-white/10 hover:shadow-xl hover:shadow-black/50 transition-all duration-300 group hover:-translate-y-1">
                            <div className="flex justify-between items-start">
                                <span className="text-sm font-medium text-gray-400 uppercase tracking-wider">Total Subscribers</span>
                                <div className="p-2.5 bg-red-500/10 text-red-500 rounded-xl group-hover:bg-red-500/20 transition-colors">
                                    <Users size={20} />
                                </div>
                            </div>
                            <div className="mt-4">
                                <span className="text-2xl font-bold text-white tracking-tight">
                                    {insightsLoading ? '...' : formatNumber(analytics.subscribers)}
                                </span>
                            </div>
                        </div>

                        <div className="bg-[#0f172a] border border-gray-800 rounded-2xl p-5 hover:border-white/10 hover:shadow-xl hover:shadow-black/50 transition-all duration-300 group hover:-translate-y-1">
                            <div className="flex justify-between items-start">
                                <span className="text-sm font-medium text-gray-400 uppercase tracking-wider">Total Views</span>
                                <div className="p-2.5 bg-blue-500/10 text-blue-500 rounded-xl group-hover:bg-blue-500/20 transition-colors">
                                    <Eye size={20} />
                                </div>
                            </div>
                            <div className="mt-4">
                                <span className="text-2xl font-bold text-white tracking-tight">
                                    {insightsLoading ? '...' : formatNumber(analytics.views)}
                                </span>
                            </div>
                        </div>

                        <div className="bg-[#0f172a] border border-gray-800 rounded-2xl p-5 hover:border-white/10 hover:shadow-xl hover:shadow-black/50 transition-all duration-300 group hover:-translate-y-1">
                            <div className="flex justify-between items-start">
                                <span className="text-sm font-medium text-gray-400 uppercase tracking-wider">Total Videos</span>
                                <div className="p-2.5 bg-emerald-500/10 text-emerald-500 rounded-xl group-hover:bg-emerald-500/20 transition-colors">
                                    <Film size={20} />
                                </div>
                            </div>
                            <div className="mt-4">
                                <span className="text-2xl font-bold text-white tracking-tight">
                                    {insightsLoading ? '...' : formatNumber(analytics.videos)}
                                </span>
                            </div>
                        </div>

                        <div 
                            className="bg-[#0f172a] border border-gray-800 rounded-2xl p-5 cursor-pointer hover:border-blue-500/50 hover:bg-[#131c36] transition-all duration-300 group hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-900/20 active:scale-[0.98]"
                            onClick={() => navigate('/dashboard/accounts')}
                        >
                            <div className="flex justify-between items-start">
                                <span className="text-sm font-medium text-gray-400 uppercase tracking-wider">Connected Accounts</span>
                                <div className="p-2.5 bg-orange-500/10 text-orange-500 rounded-xl group-hover:bg-orange-500/20 transition-colors">
                                    <Link2 size={20} />
                                </div>
                            </div>
                            <div className="mt-4 flex items-center justify-between">
                                <span className="text-2xl font-bold text-white tracking-tight">{analytics.connectedAccounts}</span>
                                <div className="flex -space-x-2">
                                    {['youtube', 'instagram', 'linkedin', 'facebook'].map(p => {
                                        const count = accounts.filter(a => a.platform === p).length;
                                        return count > 0 ? (
                                            <div key={p} className="w-7 h-7 rounded-full bg-gray-900 border-2 border-[#0f172a] group-hover:border-[#131c36] flex items-center justify-center transition-colors">
                                                {getPlatformIcon(p, 12)}
                                            </div>
                                        ) : null;
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Charts Grid */}
                    {hasAnalyticsData ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="bg-[#0f172a] border border-gray-800 rounded-2xl p-5 hover:border-white/5 transition-all duration-300 shadow-sm">
                                <div className="flex justify-between items-center mb-6">
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 bg-blue-500/10 text-blue-500 rounded-lg">
                                            <Eye size={18} />
                                        </div>
                                        <span className="font-semibold text-white">Views Over Time</span>
                                    </div>
                                    <span className="text-xs text-gray-500 bg-gray-900/50 px-2.5 py-1 rounded-full border border-gray-800">Last 30 days</span>
                                </div>
                                <div className="h-[240px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={viewsData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                                            <defs>
                                                <linearGradient id="viewsGradient" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.15} />
                                                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                            <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} interval={6} />
                                            <YAxis tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={formatNumber} />
                                            <Tooltip content={<CustomTooltip />} />
                                            <Area type="monotone" dataKey="views" name="Views" stroke="#3b82f6" strokeWidth={2.5} fill="url(#viewsGradient)" />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            <div className="bg-[#0f172a] border border-gray-800 rounded-2xl p-5 hover:border-white/5 transition-all duration-300 shadow-sm">
                                <div className="flex justify-between items-center mb-6">
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 bg-emerald-500/10 text-emerald-500 rounded-lg">
                                            <Users size={18} />
                                        </div>
                                        <span className="font-semibold text-white">Subscriber Growth</span>
                                    </div>
                                    <span className="text-xs text-gray-500 bg-gray-900/50 px-2.5 py-1 rounded-full border border-gray-800">Last 30 days</span>
                                </div>
                                <div className="h-[240px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={subscriberData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                                            <defs>
                                                <linearGradient id="subsGradient" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.15} />
                                                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                            <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} interval={6} />
                                            <YAxis tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={formatNumber} />
                                            <Tooltip content={<CustomTooltip />} />
                                            <Area type="monotone" dataKey="subscribers" name="Subscribers" stroke="#10b981" strokeWidth={2.5} fill="url(#subsGradient)" />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    ) : null}

                    {/* Recent Uploads */}
                    <div className="bg-[#0f172a] border border-gray-800 rounded-2xl overflow-hidden shadow-sm">
                        <div className="p-5 border-bottom border-gray-800 flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <Film size={18} className="text-gray-400" />
                                <span className="font-semibold text-white">Recent Uploads</span>
                            </div>
                            <Link to="/dashboard/posts" className="text-sm font-medium text-blue-500 hover:text-blue-400 transition-colors flex items-center gap-1">
                                View all <ArrowRight size={14} />
                            </Link>
                        </div>
                        
                        {uploadsLoading ? (
                            <div className="p-10 text-center text-gray-500">Loading uploads...</div>
                        ) : filteredUploads.length === 0 ? (
                            <div className="p-12 text-center">
                                <div className="inline-flex p-4 bg-gray-900 rounded-full text-gray-500 mb-4">
                                    <Video size={24} />
                                </div>
                                <h3 className="text-white font-medium mb-1">No uploads yet</h3>
                                <p className="text-gray-500 text-sm mb-6">Start by uploading your first video.</p>
                                <Link to="/dashboard/upload">
                                    <button className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors">
                                        Upload Video
                                    </button>
                                </Link>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr className="border-b border-gray-800">
                                            <th className="px-5 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Video</th>
                                            <th className="px-5 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Platform</th>
                                            <th className="px-5 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                                            <th className="px-5 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                                            <th className="px-5 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Link</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-800">
                                        {filteredUploads.map(upload => (
                                            <tr key={upload.id} className="hover:bg-white/[0.02] transition-colors group">
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-12 h-8 rounded-md bg-gray-800 overflow-hidden flex-shrink-0">
                                                            {upload.thumbnail_url ? (
                                                                <img src={upload.thumbnail_url} className="w-full h-full object-cover" alt="" />
                                                            ) : (
                                                                <div className="w-full h-full flex items-center justify-center"><Video size={12} className="text-gray-600" /></div>
                                                            )}
                                                        </div>
                                                        <span className="text-sm font-medium text-gray-200 line-clamp-1">{upload.title || 'Untitled'}</span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-2">
                                                        {getPlatformIcon(upload.platform, 14)}
                                                        <span className="text-xs text-gray-400 capitalize">{upload.platform}</span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 text-xs text-gray-500">
                                                    {formatRelativeDate(upload.published_at || upload.created_at)}
                                                </td>
                                                <td className="px-5 py-4">
                                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide ${
                                                        upload.status === 'published' ? 'bg-emerald-500/10 text-emerald-500' :
                                                        upload.status === 'failed' ? 'bg-red-500/10 text-red-500' :
                                                        'bg-blue-500/10 text-blue-500'
                                                    }`}>
                                                        <div className={`w-1 h-1 rounded-full ${
                                                            upload.status === 'published' ? 'bg-emerald-500' :
                                                            upload.status === 'failed' ? 'bg-red-500' :
                                                            'bg-blue-500'
                                                        }`} />
                                                        {upload.status ? upload.status.toUpperCase() : 'PUBLISHED'}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-4 text-right">
                                                    {upload.video_url ? (
                                                        <a href={upload.video_url} target="_blank" rel="noopener noreferrer" className="p-2 text-gray-500 hover:text-white transition-colors inline-block">
                                                            <ExternalLink size={16} />
                                                        </a>
                                                    ) : (
                                                        <span className="text-gray-700">—</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            ) : (
                renderEmptyState()
            )}
        </div>
    );
};

export default Dashboard;
