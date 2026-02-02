import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    CheckCircle2, ArrowRight, Youtube, Facebook,
    Linkedin, Instagram, Play, Layers, Zap, Clock, Globe,
    Upload as UploadIcon, BarChart3, ShieldCheck, ChevronRight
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
                        <span className="logo-text">Crosspost AI</span>
                    </div>
                    <div className="nav-actions">
                        <Link to="/login" className="nav-link">Sign In</Link>
                        <button onClick={() => navigate('/login')} className="btn-primary">
                            Get Started Free
                        </button>
                    </div>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="hero">
                <div className="hero-content">
                    <ScrollReveal>
                        <div className="badge-pill">
                            <span className="badge-dot"></span>
                            New: AI Caption Generation
                        </div>
                    </ScrollReveal>

                    <ScrollReveal delay={100}>
                        <h1 className="hero-title">
                            Upload once.<br />
                            <span className="text-gradient">Publish everywhere.</span>
                        </h1>
                    </ScrollReveal>

                    <ScrollReveal delay={200}>
                        <p className="hero-subtitle">
                            The intelligent platform for creators to distribute video content across YouTube,
                            TikTok, and Instagram in seconds. No more manual uploading.
                        </p>
                    </ScrollReveal>

                    <ScrollReveal delay={300}>
                        <div className="hero-cta-group">
                            <button onClick={handleGetStarted} className="btn-hero">
                                Get Started Free <ArrowRight size={18} />
                            </button>
                            <Link to="/login" className="btn-secondary">
                                Sign In
                            </Link>
                        </div>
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
                                <div className="platform-item"><span style={{ fontWeight: 800, fontSize: '14px' }}>Tk</span> <span>TikTok</span> <div className="spinner-icon"></div></div>
                            </div>
                        </div>
                    </div>
                </ScrollReveal>
            </section>

            {/* Platform Marquee / Trust */}
            <div className="trust-section">
                <p>TRUSTED BY CREATORS GROWING ON</p>
                <div className="logos-row">
                    <div className="logo-item"><Youtube size={24} /> YouTube</div>
                    <div className="logo-item"><Facebook size={24} /> Facebook</div>
                    <div className="logo-item"><Linkedin size={24} /> LinkedIn</div>
                    <div className="logo-item"><Instagram size={24} /> Instagram</div>
                    <div className="logo-item">TikTok</div>
                </div>
            </div>

            {/* Workflow Section */}
            <section className="workflow-section">
                <ScrollReveal>
                    <div className="section-header">
                        <h2>Your entire workflow,<br />automated.</h2>
                        <p>Focus on creating. Let us handle the distribution logistics.</p>
                    </div>
                </ScrollReveal>

                <div className="workflow-grid">
                    <ScrollReveal delay={100} className="feature-card glass-panel">
                        <div className="icon-box"><UploadIcon size={24} /></div>
                        <h3>Smart Upload</h3>
                        <p>Drag & drop your video. We automatically optimize formats for Shorts, Reels, and TikToks.</p>
                    </ScrollReveal>

                    <ScrollReveal delay={200} className="feature-card glass-panel">
                        <div className="icon-box"><Zap size={24} /></div>
                        <h3>AI Captions</h3>
                        <p>Generate viral captions and hashtags tailored to each platform's specific audience.</p>
                    </ScrollReveal>

                    <ScrollReveal delay={300} className="feature-card glass-panel">
                        <div className="icon-box"><Clock size={24} /></div>
                        <h3>Scheduling</h3>
                        <p>Set it and forget it. Schedule content for peak engagement times across timezones.</p>
                    </ScrollReveal>

                    <ScrollReveal delay={400} className="feature-card glass-panel">
                        <div className="icon-box"><BarChart3 size={24} /></div>
                        <h3>Unified Analytics</h3>
                        <p>Track performance across all platforms in one simple dashboard.</p>
                    </ScrollReveal>
                </div>
            </section>

            {/* Problem / Solution */}
            <section className="comparison-section">
                <div className="comparison-container glass-panel">
                    <div className="comparison-col manual">
                        <div className="col-header text-muted">The Old Way</div>
                        <ul>
                            <li><span className="x-mark">×</span> Uploading to 5 apps manually</li>
                            <li><span className="x-mark">×</span> Copy-pasting captions</li>
                            <li><span className="x-mark">×</span> Re-editing for aspect ratios</li>
                            <li><span className="x-mark">×</span> Losing hours every week</li>
                        </ul>
                    </div>
                    <div className="divider"></div>
                    <div className="comparison-col automated">
                        <div className="col-header text-primary">With Crosspost AI</div>
                        <ul>
                            <li><span className="check-mark"><CheckCircle2 size={16} /></span> <strong>One click</strong> publish everywhere</li>
                            <li><span className="check-mark"><CheckCircle2 size={16} /></span> <strong>AI auto-generated</strong> captions</li>
                            <li><span className="check-mark"><CheckCircle2 size={16} /></span> <strong>Auto-compliance</strong> checks</li>
                            <li><span className="check-mark"><CheckCircle2 size={16} /></span> <strong>Save 10+ hours</strong>/week</li>
                        </ul>
                    </div>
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
                                "I built Crosspost AI to remove the friction from video distribution, letting creators focus entirely on their craft."
                            </p>
                            <div className="founder-identity">
                                <span className="founder-name">Arush Dwivedi</span>
                                <span className="founder-role">Founder, Crosspost AI</span>
                            </div>
                        </div>
                    </div>
                </ScrollReveal>
            </section>

            {/* CTA Section */}
            <section className="cta-section">
                <ScrollReveal>
                    <div className="cta-content">
                        <h2>Ready to go viral?</h2>
                        <p>Join thousands of creators saving time and growing faster with Crosspost AI.</p>
                        <button onClick={handleGetStarted} className="btn-cta">
                            Start Publishing Free <ChevronRight size={20} />
                        </button>
                    </div>
                </ScrollReveal>
            </section>

            {/* Footer */}
            <footer className="footer">
                <div className="footer-content">
                    <div className="footer-brand">
                        <div className="logo-text">Crosspost AI</div>
                        <p>© 2026 Crosspost AI. All rights reserved.</p>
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
