import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    CheckCircle2, ArrowRight, Youtube,
    Linkedin, Instagram, Play, Zap, Clock, Globe,
    Upload as UploadIcon, BarChart3, ChevronRight,
    Rocket, Sparkles, Calendar, X, Copy, TrendingDown, AlertCircle
} from 'lucide-react';
import './LandingPage.css';

// Simple Scroll Reveal Component for animations
const ScrollReveal = ({ children, className = '', delay = 0 }) => {
    const [isVisible, setIsVisible] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsVisible(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.1 }
        );

        if (ref.current) observer.observe(ref.current);
        return () => observer.disconnect();
    }, []);

    return (
        <div
            ref={ref}
            className={`reveal ${isVisible ? 'visible' : ''} ${className}`}
            style={{ transitionDelay: `${delay}ms` }}
        >
            {children}
        </div>
    );
};

// Single source of truth for platform status — used in Preview and Trust sections
const PLATFORMS = [
    { id: 'youtube', label: 'YouTube', Icon: Youtube, color: '#FF0000', available: true },
    { id: 'instagram', label: 'Instagram', Icon: Instagram, color: '#E4405F', available: false },
    { id: 'linkedin', label: 'LinkedIn', Icon: Linkedin, color: '#0A66C2', available: false },
    { id: 'more', label: 'More Platforms', Icon: Globe, color: '#94a3b8', available: false },
];

const LandingPage = () => {
    // const { user } = useAuth(); // Removed as we want static marketing page behavior
    const navigate = useNavigate();

    const handleGetStarted = () => {
        navigate('/login');
    };

    return (
        <div className="landing-page">
            {/* Ambient Background */}
            <div className="ambient-glow glow-1"></div>
            <div className="ambient-glow glow-2"></div>

            {/* Navbar */}
            <nav className="navbar glass-panel">
                <div className="nav-content">
                    <div className="logo cursor-pointer" onClick={() => navigate('/')}>
                        <div className="logo-icon">
                            <Zap size={20} fill="currentColor" />
                        </div>
                        <span className="logo-text">CrossPost AI</span>
                    </div>
                    <div className="nav-actions">
                        <Link to="/login" className="nav-link">Sign In</Link>
                        <button onClick={() => navigate('/login')} className="btn-primary">
                            Start Free Beta
                        </button>
                    </div>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="hero">
                <div className="hero-content">
                    <ScrollReveal>
                        <div className="early-beta-badge">
                            <Rocket size={13} />
                            <span className="ebadge-title">EARLY CREATOR BETA</span>
                            <span className="ebadge-sep" />
                            <span className="ebadge-sub">🚀 Perfect for creators managing multiple YouTube channels.</span>
                        </div>
                    </ScrollReveal>

                    <ScrollReveal delay={100}>
                        <h1 className="hero-title">
                            Upload Once.
                            <br />
                            <span className="text-gradient">Publish to All Your YouTube Channels.</span>
                        </h1>
                    </ScrollReveal>

                    <ScrollReveal delay={200}>
                        <p className="hero-subtitle">
                            Connect your channels and CrossPost AI automatically publishes your video to every connected YouTube channel in one click.
                        </p>
                        <div className="hero-beta-note">
                            <span className="beta-live"><span className="live-dot" />YouTube — live now</span>
                            <span className="beta-soon">Instagram, LinkedIn &amp; more launching soon</span>
                        </div>
                    </ScrollReveal>

                    <ScrollReveal delay={300}>
                        <div className="hero-cta-group">
                            <button onClick={handleGetStarted} className="btn-hero">
                                <Youtube size={17} /> Join Free Beta <ArrowRight size={17} />
                            </button>
                            <Link to="/login" className="btn-secondary">
                                Sign In
                            </Link>
                        </div>
                        <p className="hero-under-cta">No credit card required &bull; Setup takes less than 30 seconds.</p>
                    </ScrollReveal>
                </div>

                {/* Hero Visual */}
                <ScrollReveal delay={400} className="hero-visual-container">
                    <div className="hero-visual glass-panel">
                        <div className="visual-header">
                            <div className="window-dots">
                                <span></span><span></span><span></span>
                            </div>
                            <div className="visual-address">crosspost.ai/dashboard</div>
                        </div>
                        <div className="visual-body">
                            <div className="upload-card">
                                <div className="folder-icon"><Play size={24} fill="var(--primary)" color="var(--primary)" /></div>
                                <div className="file-info">
                                    <div className="file-name">My_Vlog_Final.mp4</div>
                                    <div className="file-status">Processing...</div>
                                </div>
                                <div className="progress-bar"><div className="progress-fill"></div></div>
                            </div>

                            <div className="distribution-lines">
                                <div className="line line-1"></div>
                                <div className="line line-2"></div>
                                <div className="line line-3"></div>
                            </div>

                            <div className="platform-grid">
                                <div className="platform-item"><Youtube size={20} /> <span>YouTube</span> <CheckCircle2 size={14} className="success-icon" /></div>
                                <div className="platform-item"><Instagram size={20} /> <span>Instagram</span> <div className="spinner-icon"></div></div>
                                <div className="platform-item"><Linkedin size={20} /> <span>LinkedIn</span> <div className="spinner-icon"></div></div>
                            </div>
                        </div>
                    </div>
                </ScrollReveal>
            </section>



            {/* Problem Section */}
            <section className="problem-section">
                <ScrollReveal>
                    <div className="section-header">
                        <div className="section-eyebrow">Sound familiar?</div>
                        <h2>The creator's biggest <span className="text-gradient-primary">time-waster</span></h2>
                        <p>Every creator with multiple channels runs into the same wall.</p>
                    </div>
                </ScrollReveal>
                <ScrollReveal delay={100}>
                    <div className="problem-grid">
                        {[
                            { Icon: Copy, text: 'Uploading the same video to multiple channels manually' },
                            { Icon: AlertCircle, text: 'Copy-pasting titles, descriptions and tags across platforms' },
                            { Icon: Clock, text: 'Wasting hours on repetitive manual uploads' },
                            { Icon: TrendingDown, text: 'Missing optimal publishing windows due to slow uploads' },
                        ].map(({ Icon, text }) => (
                            <div key={text} className="problem-item">
                                <span className="problem-icon"><Icon size={18} /></span>
                                <span>{text}</span>
                            </div>
                        ))}
                    </div>
                    <div className="problem-solution-line">
                        CrossPost AI automates all of this — so you never do it manually again.
                    </div>
                </ScrollReveal>
            </section>

            {/* How it Works */}
            <section className="how-it-works-section">
                <ScrollReveal>
                    <div className="section-header">
                        <div className="section-eyebrow">Simple &amp; Fast</div>
                        <h2>How <span className="text-gradient-primary">CrossPost AI</span> Works</h2>
                    </div>
                </ScrollReveal>
                <div className="hiw-steps">
                    <ScrollReveal delay={100} className="hiw-step">
                        <div className="hiw-step-num">1</div>
                        <div className="hiw-step-icon"><Youtube size={28} /></div>
                        <h3>Connect your YouTube channels</h3>
                        <p>Securely connect your YouTube channels via OAuth. No passwords stored.</p>
                    </ScrollReveal>
                    <div className="hiw-connector" />
                    <ScrollReveal delay={200} className="hiw-step">
                        <div className="hiw-step-num">2</div>
                        <div className="hiw-step-icon"><UploadIcon size={28} /></div>
                        <h3>Upload your video once</h3>
                        <p>Drag &amp; drop your video and add the title once.</p>
                    </ScrollReveal>
                    <div className="hiw-connector" />
                    <ScrollReveal delay={300} className="hiw-step">
                        <div className="hiw-step-num">3</div>
                        <div className="hiw-step-icon"><CheckCircle2 size={28} /></div>
                        <h3>Published to all instantly</h3>
                        <p>CrossPost AI successfully posts to all connected YouTube channels simultaneously.</p>
                    </ScrollReveal>
                </div>
            </section>



            {/* What You Can Do Today */}
            <section className="today-section">
                <ScrollReveal>
                    <div className="section-header">
                        <div className="section-eyebrow">Available now</div>
                        <h2>What you can do <span className="text-gradient-primary">today</span></h2>
                    </div>
                </ScrollReveal>
                <div className="today-grid">
                    {[
                        { Icon: Youtube, title: 'Connect multiple YouTube channels', desc: 'Securely connect and manage all your YouTube channels from one dashboard.', delay: 100 },
                        { Icon: UploadIcon, title: 'Upload once, publish to all channels', desc: 'Push videos to every connected YouTube channel automatically.', delay: 200 },
                        { Icon: Zap, title: 'Automatic Short Detection', desc: 'Automatically detects Shorts vs Long videos.', delay: 300 },
                        { Icon: BarChart3, title: 'Simple Creator Dashboard', desc: 'See all your channel uploads and status in one clean layout.', delay: 400 },
                    ].map(({ Icon, title, desc, delay }) => (
                        <ScrollReveal key={title} delay={delay} className="today-card glass-panel">
                            <span className="today-check"><CheckCircle2 size={15} /></span>
                            <div className="icon-box"><Icon size={22} /></div>
                            <h3>{title}</h3>
                            <p>{desc}</p>
                        </ScrollReveal>
                    ))}
                </div>

                {/* Coming Soon features */}
                <ScrollReveal delay={200}>
                    <div className="coming-soon-features">
                        <div className="csf-header">
                            <Rocket size={15} />
                            Coming Soon
                        </div>
                        <div className="csf-grid">
                            {[
                                { Icon: Instagram, text: 'Instagram publishing' },
                                { Icon: Linkedin, text: 'LinkedIn video publishing' },
                                { Icon: Calendar, text: 'Multi-platform scheduling' },
                            ].map(({ Icon, text }) => (
                                <div key={text} className="csf-item">
                                    <Icon size={14} />
                                    <span>{text}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </ScrollReveal>
            </section>

            {/* Key Benefits */}
            <section className="benefits-section">
                <ScrollReveal>
                    <div className="section-header">
                        <div className="section-eyebrow">Why creators love it</div>
                        <h2>Why creators love <span className="text-gradient-primary">CrossPost AI</span></h2>
                    </div>
                </ScrollReveal>
                <div className="benefits-grid">
                    {[
                        { icon: '⏰', title: 'Save hours every week', desc: 'Stop spending time on repetitive manual uploads.' },
                        { icon: '📊', title: 'Manage all channels', desc: 'Control all your YouTube channels from a single dashboard.' },
                        { icon: '⚡', title: 'Smart detection', desc: 'Automatically detects Shorts vs Long videos.' },
                        { icon: '🧠', title: 'AI Automation (coming soon)', desc: 'Generate optimized AI titles and hashtags automatically.' },
                    ].map(({ icon, title, desc }) => (
                        <ScrollReveal key={title} className="benefit-card glass-panel">
                            <span className="benefit-icon">{icon}</span>
                            <h3>{title}</h3>
                            <p>{desc}</p>
                        </ScrollReveal>
                    ))}
                </div>
            </section>

            {/* Founder Section */}
            <section className="founder-section">
                <ScrollReveal>
                    <div className="founder-content">
                        <div className="founder-photo-col">
                            <img src="/founder.png?v=1" alt="Arush Dwivedi" className="founder-img" />
                        </div>
                        <div className="founder-text-col">
                            <p className="founder-message">
                                "I built CrossPost AI because I was spending more time uploading than creating. Now I publish to all my channels in one click."
                            </p>
                            <div className="founder-identity">
                                <span className="founder-name">Arush Dwivedi</span>
                                <span className="founder-role">Founder, CrossPost AI</span>
                            </div>
                        </div>
                    </div>
                </ScrollReveal>
            </section>

            {/* CTA Section */}
            <section className="cta-section">
                <ScrollReveal>
                    <div className="cta-content">
                        <h2>Start publishing faster today.</h2>
                        <p>Be among the first creators using CrossPost AI. Free forever during beta.</p>
                        <button onClick={handleGetStarted} className="btn-cta">
                            <Youtube size={20} /> Join the Free Beta <ChevronRight size={20} />
                        </button>
                        <p className="cta-subtext">Be among the first creators using CrossPost AI.</p>
                    </div>
                </ScrollReveal>
            </section>

            {/* Footer */}
            <footer className="footer">
                <div className="footer-tagline">
                    Upload once → publish to all your YouTube channels.
                </div>
                <div className="footer-content">
                    <div className="footer-brand">
                        <div className="logo-text">CrossPost AI</div>
                        <p>© 2026 CrossPost AI. All rights reserved.</p>
                    </div>

                    {/* Roadmap preview */}
                    <div className="footer-roadmap">
                        <div className="roadmap-heading"><Sparkles size={12} /> Coming Soon</div>
                        <ul className="roadmap-list">
                            <li><Instagram size={12} /> Instagram Reels</li>
                            <li><Linkedin size={12} /> LinkedIn Video Publishing</li>
                            <li><Zap size={12} /> Multi-platform Scheduling</li>
                        </ul>
                    </div>

                    <div className="footer-links">
                        <Link to="/about">About</Link>
                        <Link to="/privacy">Privacy Policy</Link>
                        <Link to="/terms">Terms of Service</Link>
                        <Link to="/contact">Contact</Link>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default LandingPage;
