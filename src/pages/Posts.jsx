import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    FileText, Calendar, CheckCircle2, Clock, AlertCircle, ExternalLink,
    Youtube, Facebook, Linkedin, Instagram, Trash2, Plus, Filter
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './Posts.css';

const PLATFORM_CONFIG = {
    youtube: { label: 'YouTube', icon: Youtube, color: '#FF0000' },
    instagram: { label: 'Instagram', icon: Instagram, color: '#E4405F' },
    linkedin: { label: 'LinkedIn', icon: Linkedin, color: '#0A66C2' },
    facebook: { label: 'Facebook', icon: Facebook, color: '#1877F2' },
};

const Posts = () => {
    const { user } = useAuth();
    const { showToast } = useToast();
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all'); // all, published, scheduled

    useEffect(() => {
        if (user) loadPosts();
    }, [user]);

    const loadPosts = async () => {
        try {
            const { data, error } = await supabase
                .from('posts')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });

            if (error) throw error;
            setPosts(data || []);
        } catch (err) {
            console.error('Error loading posts:', err);
            showToast('Failed to load posts', 'error');
        } finally {
            setLoading(false);
        }
    };

    const deletePost = async (postId) => {
        if (!window.confirm('Are you sure you want to delete this post?')) return;
        try {
            const { error } = await supabase
                .from('posts')
                .delete()
                .eq('id', postId);
            if (error) throw error;
            setPosts(prev => prev.filter(p => p.id !== postId));
            showToast('Post deleted', 'success');
        } catch (err) {
            console.error('Error deleting post:', err);
            showToast('Failed to delete post', 'error');
        }
    };

    const filteredPosts = posts.filter(post => {
        if (filter === 'all') return true;
        return post.status === filter;
    });

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short', day: 'numeric', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    };

    if (loading) {
        return (
            <div className="posts-wrapper">
                <div className="posts-loading">Loading posts...</div>
            </div>
        );
    }

    return (
        <div className="posts-wrapper">
            <div className="posts-header">
                <div>
                    <h1>Posts</h1>
                    <p>All your published and scheduled posts.</p>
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
                    {[
                        { id: 'all', label: 'All', icon: FileText },
                        { id: 'published', label: 'Published', icon: CheckCircle2 },
                        { id: 'scheduled', label: 'Scheduled', icon: Clock },
                    ].map(f => (
                        <button
                            key={f.id}
                            className={`filter-tab ${filter === f.id ? 'active' : ''}`}
                            onClick={() => setFilter(f.id)}
                        >
                            <f.icon size={14} />
                            {f.label}
                            {f.id === 'all' && <span className="filter-count">{posts.length}</span>}
                        </button>
                    ))}
                </div>
            </div>

            {/* Posts List */}
            {filteredPosts.length === 0 ? (
                <div className="posts-empty">
                    <div className="posts-empty-icon">
                        <FileText size={36} />
                    </div>
                    <h3>No posts yet</h3>
                    <p>Your published and scheduled posts will appear here.</p>
                    <Link to="/dashboard/upload">
                        <button className="btn-primary-posts">
                            Create First Post
                        </button>
                    </Link>
                </div>
            ) : (
                <div className="posts-list">
                    {filteredPosts.map(post => (
                        <div key={post.id} className="post-card">
                            <div className="post-card-header">
                                <div className="post-title">{post.title || 'Untitled'}</div>
                                <div className={`post-status-badge ${post.status}`}>
                                    {post.status === 'published' && <><CheckCircle2 size={12} /> Published</>}
                                    {post.status === 'scheduled' && <><Clock size={12} /> Scheduled</>}
                                </div>
                            </div>

                            {post.description && (
                                <div className="post-description">{post.description}</div>
                            )}

                            <div className="post-card-footer">
                                <div className="post-platforms">
                                    {(post.platforms || []).map(pid => {
                                        const cfg = PLATFORM_CONFIG[pid];
                                        if (!cfg) return null;
                                        const Icon = cfg.icon;
                                        return (
                                            <div key={pid} className="post-platform-chip" title={cfg.label}>
                                                <Icon size={14} style={{ color: cfg.color }} />
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="post-date">
                                    {post.status === 'scheduled' ? (
                                        <><Clock size={12} /> {formatDate(post.scheduled_at)}</>
                                    ) : (
                                        <>{formatDate(post.published_at || post.created_at)}</>
                                    )}
                                </div>
                                <button className="post-delete-btn" onClick={() => deletePost(post.id)} title="Delete">
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Posts;
