import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    Plus, Video, Calendar, AlertCircle, CheckCircle2,
    MoreHorizontal, Edit2, Trash2, Sparkles,
    Youtube, Facebook, Linkedin, Instagram
} from 'lucide-react';
import { Button } from '../components/Button';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import './Dashboard.css';

const Dashboard = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [loading, setLoading] = useState(true);
    const [videos, setVideos] = useState([]);
    const [accounts, setAccounts] = useState([]);
    const [filter, setFilter] = useState('ALL');

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        try {
            const [videosData, accountsData] = await Promise.all([
                api.getVideos(),
                api.getAccounts()
            ]);
            setVideos(videosData);
            setAccounts(accountsData);
        } catch (error) {
            showToast('Failed to load dashboard data', 'error');
        } finally {
            setLoading(false);
        }
    };

    const stats = {
        total: videos.length,
        posted: videos.filter(v => v.status === 'POSTED').length,
        scheduled: videos.filter(v => v.status === 'SCHEDULED').length,
        manual: videos.filter(v => v.status === 'MANUAL_REQUIRED').length
    };

    const filteredVideos = videos.filter(video => {
        if (filter === 'ALL') return true;
        return video.status === filter;
    });

    const getPlatformIcon = (platform) => {
        const props = { size: 14 };
        switch (platform.toLowerCase()) {
            case 'youtube': return <Youtube {...props} color="#FF0000" />;
            case 'facebook': return <Facebook {...props} color="#1877F2" />;
            case 'linkedin': return <Linkedin {...props} color="#0A66C2" />;
            case 'instagram': return <Instagram {...props} color="#E4405F" />;
            case 'tiktok': return <span style={{ fontSize: '10px', fontWeight: 'bold' }}>TK</span>;
            default: return <Video {...props} />;
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    };

    const handleDelete = async (e, id) => {
        e.preventDefault(); // Prevent navigation if within Link
        if (window.confirm('Are you sure you want to delete this video?')) {
            // In a real app, call api.deleteVideo(id)
            const newVideos = videos.filter(v => v.id !== id);
            setVideos(newVideos);
            // Update local storage to persist
            localStorage.setItem('videos', JSON.stringify(newVideos));
            showToast('Video deleted', 'success');
        }
    };

    if (loading) {
        return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading dashboard...</div>;
    }

    return (
        <div className="dashboard-container">
            {/* Header */}
            <div className="dashboard-header">
                <div>
                    <h1>Dashboard</h1>
                    <p>Overview of your content performance</p>
                </div>
                <Link to="/dashboard/upload">
                    <button className="btn-primary-dash">
                        <Plus size={18} />
                        Upload New Video
                    </button>
                </Link>
            </div>

            {/* Stats Grid */}
            <div className="stats-grid">
                <StatCard
                    label="Total Videos"
                    value={stats.total}
                    icon={<Video size={20} />}
                />
                <StatCard
                    label="Posted"
                    value={stats.posted}
                    icon={<CheckCircle2 size={20} color="var(--success)" />}
                />
                <StatCard
                    label="Scheduled"
                    value={stats.scheduled}
                    icon={<Calendar size={20} color="var(--warning)" />}
                />
                <StatCard
                    label="Action Needed"
                    value={stats.manual}
                    icon={<AlertCircle size={20} color="var(--error)" />}
                />
            </div>

            <div className="dashboard-main">
                {/* Main Content: Recent Videos */}
                <div className="dashboard-section">
                    <div className="section-header">
                        <div className="section-title">Recent Videos</div>
                        <div className="filter-group">
                            {['ALL', 'POSTED', 'SCHEDULED', 'MANUAL_REQUIRED'].map((f) => (
                                <button
                                    key={f}
                                    className={`filter-btn ${filter === f ? 'active' : ''}`}
                                    onClick={() => setFilter(f)}
                                >
                                    {f === 'MANUAL_REQUIRED' ? 'Action' : f.charAt(0) + f.slice(1).toLowerCase()}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="video-list">
                        {filteredVideos.length === 0 ? (
                            <div className="empty-state">
                                <div className="empty-icon-circle">
                                    <Video size={32} />
                                </div>
                                <h3 className="empty-title" style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)' }}>No videos found</h3>
                                <p style={{ marginBottom: '1.5rem', color: 'var(--text-muted)' }}>
                                    {filter === 'ALL'
                                        ? "You haven't uploaded any videos yet."
                                        : "No videos match this filter."}
                                </p>
                                {filter === 'ALL' && (
                                    <Link to="/dashboard/upload">
                                        <button className="btn-primary-dash" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
                                            Create First Post
                                        </button>
                                    </Link>
                                )}
                            </div>
                        ) : (
                            filteredVideos.map(video => (
                                <div key={video.id} className="video-item">
                                    <img src={video.thumbnail || 'https://via.placeholder.com/150'} alt="" className="video-thumb" />

                                    <div className="video-info">
                                        <div className="video-title">{video.caption || 'Untitled Video'}</div>
                                        <div className="video-meta">
                                            {formatDate(video.createdAt)}
                                        </div>
                                    </div>

                                    <div className="platform-icons">
                                        {video.platforms.map(p => (
                                            <div key={p} title={p}>
                                                {getPlatformIcon(p)}
                                            </div>
                                        ))}
                                    </div>

                                    <div>
                                        <StatusBadge status={video.status} />
                                    </div>

                                    <div className="item-actions">
                                        <button className="icon-btn" title="Edit">
                                            <Edit2 size={16} />
                                        </button>
                                        <button className="icon-btn" title="Delete" onClick={(e) => handleDelete(e, video.id)}>
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Sidebar Widgets */}
                <aside className="sidebar-section">
                    {/* Status Snapshot */}
                    <div className="widget-card">
                        <div className="widget-title">
                            Connected Accounts
                            <Link to="/dashboard/accounts" style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--primary)', textDecoration: 'none' }}>MANAGE</Link>
                        </div>
                        <div className="account-list">
                            {['youtube', 'facebook', 'linkedin', 'instagram', 'tiktok'].map(platformId => {
                                const acc = accounts.find(a => a.id === platformId);
                                const isConnected = acc?.connected;
                                return (
                                    <div key={platformId} className="account-row">
                                        <div className="account-info">
                                            {getPlatformIcon(platformId)}
                                            <span style={{ textTransform: 'capitalize' }}>{platformId}</span>
                                        </div>
                                        <div className={`status-dot ${isConnected ? 'dot-on' : 'dot-off'}`} />
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* AI Tip */}
                    <div className="widget-card ai-tip">
                        <div className="widget-title">
                            <span>AI Insight</span>
                            <Sparkles size={14} color="var(--primary)" />
                        </div>
                        <div className="ai-tip-text">
                            Your tech review videos get <strong>2.5x more engagement</strong> on LinkedIn when posted on Tuesdays at 10 AM.
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
};

const StatCard = ({ label, value, icon }) => (
    <div className="stat-card">
        <div className="stat-header">
            <span className="stat-label">{label}</span>
            <div className="stat-icon">{icon}</div>
        </div>
        <div className="stat-value">{value}</div>
    </div>
);

const StatusBadge = ({ status }) => {
    const config = {
        'POSTED': { icon: CheckCircle2, label: 'Posted', class: 'badge-posted' },
        'SCHEDULED': { icon: Calendar, label: 'Scheduled', class: 'badge-scheduled' },
        'MANUAL_REQUIRED': { icon: AlertCircle, label: 'Manual Action', class: 'badge-action' },
        'DRAFT': { icon: Edit2, label: 'Draft', class: 'badge-draft' }
    };

    const conf = config[status] || { icon: MoreHorizontal, label: status, class: '' };
    const StatusIcon = conf.icon;

    return (
        <span className={`badge ${conf.class}`}>
            <StatusIcon size={12} />
            {conf.label}
        </span>
    );
};

export default Dashboard;
