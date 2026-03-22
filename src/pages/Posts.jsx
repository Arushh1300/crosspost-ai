import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    FileText, CheckCircle2, ExternalLink,
    Youtube, Facebook, Linkedin, Instagram, Trash2, Plus, RefreshCw, AlertCircle
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './Posts.css';

// Maps platform string → display config
const PLATFORM_CONFIG = {
    youtube:   { label: 'YouTube',   icon: Youtube,   color: '#FF0000' },
    instagram: { label: 'Instagram', icon: Instagram, color: '#E4405F' },
    linkedin:  { label: 'LinkedIn',  icon: Linkedin,  color: '#0A66C2' },
    facebook:  { label: 'Facebook',  icon: Facebook,  color: '#1877F2' },
};

const Posts = () => {
    const { user } = useAuth();
    const { showToast } = useToast();

    const [posts,   setPosts]   = useState([]);
    const [loading, setLoading] = useState(true);
    const [error,   setError]   = useState(null);
    const [filter,  setFilter]  = useState('all'); // 'all' | platform id

    // Fetch on mount (and whenever user changes)
    useEffect(() => {
        if (user?.id) fetchPosts();
    }, [user]);

    // ── Fetch posts ───────────────────────────────────────────────
    const fetchPosts = async () => {
        if (!user?.id) return;
        setLoading(true);
        setError(null);
        try {
            const { data, error: fetchError } = await supabase
                .from('posts')
                .select('id, user_id, title, video_url, platform, channel_id, channel_name, created_at')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });

            console.log('[Posts] fetchPosts response:', { data, error: fetchError });

            if (fetchError) throw fetchError;
            setPosts(data || []);
        } catch (err) {
            console.error('[Posts] fetchPosts error:', err);
            setError(err.message || 'Failed to load posts');
            showToast('Failed to load posts', 'error');
        } finally {
            setLoading(false);
        }
    };

    // ── Delete post ───────────────────────────────────────────────
    const deletePost = async (postId) => {
        const confirmed = window.confirm(
            'Are you sure you want to delete this post?\n\n' +
            '\u26a0\ufe0f This will only remove the record from your dashboard.\n' +
            'Your video will NOT be deleted from YouTube.'
        );
        if (!confirmed) return;
        try {
            const { error } = await supabase
                .from('posts')
                .delete()
                .eq('id', postId);
            if (error) throw error;
            setPosts(prev => prev.filter(p => p.id !== postId));
            showToast('Post deleted from dashboard \u2705', 'success');
        } catch (err) {
            console.error('[Posts] deletePost error:', err);
            showToast('Failed to delete post', 'error');
        }
    };

    // ── Filter logic ──────────────────────────────────────────────
    // filter === 'all' shows everything; otherwise filter by platform
    const filteredPosts = filter === 'all'
        ? posts
        : posts.filter(p => p.platform === filter);

    const platforms = [...new Set(posts.map(p => p.platform).filter(Boolean))];

    // ── Helpers ───────────────────────────────────────────────────
    const formatDate = (dateString) => {
        if (!dateString) return '—';
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short', day: 'numeric', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
        });
    };

    // ── Loading state ─────────────────────────────────────────────
    if (loading) {
        return (
            <div className="posts-wrapper">
                <div className="posts-loading">Loading posts...</div>
            </div>
        );
    }

    // ── Error state ───────────────────────────────────────────────
    if (error && posts.length === 0) {
        return (
            <div className="posts-wrapper">
                <div className="posts-empty">
                    <div className="posts-empty-icon"><AlertCircle size={36} /></div>
                    <h3>Failed to load posts</h3>
                    <p>{error}</p>
                    <button className="btn-primary-posts" onClick={fetchPosts}>Retry</button>
                </div>
            </div>
        );
    }

    // ── Render ────────────────────────────────────────────────────
    return (
        <div className="posts-wrapper">
            {/* Header */}
            <div className="posts-header">
                <div>
                    <h1>Posts</h1>
                    <p>All your uploaded videos across platforms.</p>
                </div>
                <Link to="/dashboard/upload">
                    <button className="btn-primary-posts">
                        <Plus size={18} />
                        New Post
                    </button>
                </Link>
            </div>

            {/* Filter Bar */}
            <div className="posts-filter-bar">
                <div className="filter-tabs">
                    {/* All tab */}
                    <button
                        className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
                        onClick={() => setFilter('all')}
                    >
                        <FileText size={14} />
                        All
                        <span className="filter-count">{posts.length}</span>
                    </button>

                    {/* One tab per platform that appears in posts */}
                    {platforms.map(pid => {
                        const cfg = PLATFORM_CONFIG[pid];
                        if (!cfg) return null;
                        const Icon = cfg.icon;
                        const count = posts.filter(p => p.platform === pid).length;
                        return (
                            <button
                                key={pid}
                                className={`filter-tab ${filter === pid ? 'active' : ''}`}
                                onClick={() => setFilter(pid)}
                            >
                                <Icon size={14} style={{ color: cfg.color }} />
                                {cfg.label}
                                <span className="filter-count">{count}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Manual refresh */}
                <button className="btn-refresh" onClick={fetchPosts} title="Refresh posts">
                    <RefreshCw size={14} />
                </button>
            </div>

            {/* Posts List */}
            {filteredPosts.length === 0 ? (
                <div className="posts-empty">
                    <div className="posts-empty-icon">
                        <FileText size={36} />
                    </div>
                    <h3>No posts yet</h3>
                    <p>Upload a video and it will appear here.</p>
                    <Link to="/dashboard/upload">
                        <button className="btn-primary-posts">
                            Upload Your First Video
                        </button>
                    </Link>
                </div>
            ) : (
                <div className="posts-list">
                    {filteredPosts.map(post => {
                        const cfg = PLATFORM_CONFIG[post.platform];
                        const Icon = cfg?.icon;
                        return (
                            <div key={post.id} className="post-card">
                                <div className="post-card-header">
                                    <div className="post-title">{post.title || 'Untitled'}</div>
                                    {/* Published badge — always published since we have no status col */}
                                    <div className="post-status-badge published">
                                        <CheckCircle2 size={12} /> Published
                                    </div>
                                </div>

                                {/* Platform chip + video URL */}
                                <div className="post-card-footer">
                                    <div className="post-platforms">
                                        {cfg && Icon && (
                                            <div className="post-platform-chip" title={cfg.label}>
                                                <Icon size={14} style={{ color: cfg.color }} />
                                            </div>
                                        )}
                                    </div>

                                    <div className="post-date">
                                        {formatDate(post.created_at)}
                                    </div>

                                    {post.video_url && (
                                        <a
                                            href={post.video_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="post-video-link"
                                            title="Open video"
                                        >
                                            <ExternalLink size={13} />
                                            View on {cfg?.label || post.platform}
                                        </a>
                                    )}

                                    <button
                                        className="post-delete-btn"
                                        onClick={() => deletePost(post.id)}
                                        title="Remove from dashboard only (video stays on YouTube)"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default Posts;
