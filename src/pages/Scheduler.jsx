import React, { useState, useEffect } from 'react';
import {
    Calendar, Clock, ChevronLeft, ChevronRight,
    Youtube, Facebook, Linkedin, Instagram, Plus
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import './Scheduler.css';

const PLATFORM_CONFIG = {
    youtube: { label: 'YouTube', icon: Youtube, color: '#FF0000' },
    instagram: { label: 'Instagram', icon: Instagram, color: '#E4405F' },
    linkedin: { label: 'LinkedIn', icon: Linkedin, color: '#0A66C2' },
    facebook: { label: 'Facebook', icon: Facebook, color: '#1877F2' },
};

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const Scheduler = () => {
    const { user } = useAuth();
    const [currentDate, setCurrentDate] = useState(new Date());
    const [scheduledPosts, setScheduledPosts] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (user) loadScheduledPosts();
    }, [user]);

    const loadScheduledPosts = async () => {
        try {
            const { data, error } = await supabase
                .from('posts')
                .select('*')
                .eq('user_id', user.id)
                .eq('status', 'scheduled')
                .order('scheduled_at', { ascending: true });

            if (error) throw error;
            setScheduledPosts(data || []);
        } catch (err) {
            console.error('Error loading scheduled posts:', err);
        } finally {
            setLoading(false);
        }
    };

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
    const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

    const getPostsForDay = (day) => {
        return scheduledPosts.filter(post => {
            if (!post.scheduled_at) return false;
            const postDate = new Date(post.scheduled_at);
            return postDate.getFullYear() === year &&
                postDate.getMonth() === month &&
                postDate.getDate() === day;
        });
    };

    const today = new Date();
    const isToday = (day) =>
        today.getFullYear() === year && today.getMonth() === month && today.getDate() === day;

    const calendarDays = [];
    for (let i = 0; i < firstDay; i++) calendarDays.push(null);
    for (let d = 1; d <= daysInMonth; d++) calendarDays.push(d);

    return (
        <div className="scheduler-wrapper">
            <div className="scheduler-header">
                <div>
                    <h1>Scheduler</h1>
                    <p>View and manage your scheduled posts.</p>
                </div>
                <Link to="/dashboard/upload">
                    <button className="btn-primary-sched">
                        <Plus size={18} />
                        Schedule Post
                    </button>
                </Link>
            </div>

            {/* Calendar Card */}
            <div className="calendar-card">
                <div className="calendar-nav">
                    <button className="cal-nav-btn" onClick={prevMonth}>
                        <ChevronLeft size={18} />
                    </button>
                    <div className="cal-month-label">
                        {MONTHS[month]} {year}
                    </div>
                    <button className="cal-nav-btn" onClick={nextMonth}>
                        <ChevronRight size={18} />
                    </button>
                </div>

                <div className="calendar-grid">
                    {DAYS.map(d => (
                        <div key={d} className="cal-day-header">{d}</div>
                    ))}

                    {calendarDays.map((day, idx) => {
                        if (!day) return <div key={`empty-${idx}`} className="cal-day empty" />;
                        const dayPosts = getPostsForDay(day);

                        return (
                            <div key={day} className={`cal-day ${isToday(day) ? 'today' : ''} ${dayPosts.length > 0 ? 'has-posts' : ''}`}>
                                <div className="cal-day-num">{day}</div>
                                {dayPosts.length > 0 && (
                                    <div className="cal-day-dots">
                                        {dayPosts.slice(0, 3).map((post, i) => (
                                            <div key={i} className="cal-post-dot" title={post.title} />
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Upcoming List */}
            <div className="upcoming-section">
                <div className="upcoming-title">
                    <Clock size={16} />
                    Upcoming Posts
                </div>

                {loading ? (
                    <div className="upcoming-loading">Loading...</div>
                ) : scheduledPosts.length === 0 ? (
                    <div className="upcoming-empty">
                        <Calendar size={28} />
                        <p>No scheduled posts yet. Schedule one from the Upload page.</p>
                    </div>
                ) : (
                    <div className="upcoming-list">
                        {scheduledPosts.map(post => (
                            <div key={post.id} className="upcoming-item">
                                <div className="upcoming-item-date">
                                    <div className="upcoming-date-day">
                                        {new Date(post.scheduled_at).getDate()}
                                    </div>
                                    <div className="upcoming-date-month">
                                        {MONTHS[new Date(post.scheduled_at).getMonth()].substring(0, 3)}
                                    </div>
                                </div>
                                <div className="upcoming-item-info">
                                    <div className="upcoming-item-title">{post.title || 'Untitled'}</div>
                                    <div className="upcoming-item-time">
                                        {new Date(post.scheduled_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                </div>
                                <div className="upcoming-item-platforms">
                                    {(post.platforms || []).map(pid => {
                                        const cfg = PLATFORM_CONFIG[pid];
                                        if (!cfg) return null;
                                        const Icon = cfg.icon;
                                        return <Icon key={pid} size={14} style={{ color: cfg.color }} />;
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Scheduler;
