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

            <nav className="navbar glass-panel w-full px-4 sm:px-6">
                <div className="nav-content w-full max-w-[1200px] mx-auto py-4 flex justify-between items-center">
                    <div className="logo cursor-pointer flex items-center gap-3 font-bold text-xl text-white" onClick={() => navigate('/')}>
                        <div className="logo-icon w-8 h-8 rounded-lg flex items-center justify-center text-white" style={{ background: 'linear-gradient(135deg, var(--primary) 0%, #4f46e5 100%)' }}>
                            <Zap size={20} fill="currentColor" />
                        </div>
                        <span className="logo-text hidden sm:block">CrossPost AI</span>
                    </div>
                    <div className="nav-actions flex items-center gap-4 sm:gap-6">
                        <Link to="/login" className="nav-link hidden sm:block font-medium text-slate-400 hover:text-white transition-colors">Sign In</Link>
                        <button onClick={() => navigate('/login')} className="btn-primary flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-2.5 rounded-full bg-[#5E6AD2] hover:bg-[#4F5BBD] text-white font-semibold transition-all shadow-lg shadow-indigo-500/20 text-sm sm:text-base">
                            Start Free Beta
                        </button>
                    </div>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="hero px-4 w-full flex flex-col items-center">
                <div className="hero-content w-full max-w-4xl flex flex-col items-center text-center">
                    <ScrollReveal>
                        <div className="early-beta-badge flex flex-wrap justify-center items-center gap-2 max-w-full text-center">
                            <Rocket size={13} className="shrink-0" />
                            <span className="ebadge-title text-xs sm:text-sm">EARLY CREATOR BETA</span>
                            <span className="ebadge-sep hidden sm:inline-block" />
                            <span className="ebadge-sub text-xs sm:text-sm">🚀 Perfect for creators managing multiple YouTube channels.</span>
                        </div>
                    </ScrollReveal>

                    <ScrollReveal delay={100} className="w-full">
                        <h1 className="hero-title text-4xl sm:text-5xl md:text-6xl break-words">
                            Upload Once.
                            <br />
                            <span className="text-gradient">Publish to All Your YouTube Channels.</span>
                        </h1>
                    </ScrollReveal>

                    <ScrollReveal delay={200} className="w-full px-2">
                        <p className="hero-subtitle text-base sm:text-lg md:text-xl">
                            Connect your channels and CrossPost AI automatically publishes your video to every connected YouTube channel in one click.
                        </p>
                        <div className="hero-beta-note flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-xs sm:text-sm mt-4">
                            <span className="beta-live flex items-center justify-center gap-2"><span className="live-dot" />YouTube — live now</span>
                            <span className="beta-soon">Instagram, LinkedIn &amp; more launching soon</span>
                        </div>
                    </ScrollReveal>

                    <ScrollReveal delay={300} className="w-full mt-6 sm:mt-8">
                        <div className="hero-cta-group flex flex-col sm:flex-row items-center justify-center gap-4 w-full px-4">
                            <button onClick={handleGetStarted} className="btn-hero w-full sm:w-auto flex items-center justify-center gap-2">
                                <Youtube size={17} /> Join Free Beta <ArrowRight size={17} />
                            </button>
                            <Link to="/login" className="btn-secondary w-full sm:w-auto flex items-center justify-center gap-2">
                                Sign In
                            </Link>
                        </div>
                        <p className="hero-under-cta text-xs sm:text-sm mt-4 px-2 text-center">No credit card required &bull; Setup takes less than 30 seconds.</p>
                    </ScrollReveal>
                </div>

                {/* Hero Visual */}
                <ScrollReveal delay={400} className="hero-visual-container w-full max-w-full sm:max-w-[800px] px-2 sm:px-4 mt-8 sm:mt-12 mx-auto">
                    <div className="hero-visual glass-panel w-full rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
                        <div className="visual-header bg-black/20 px-3 sm:px-4 py-3 flex items-center gap-2 sm:gap-4">
                            <div className="window-dots space-x-1.5 shrink-0">
                                <span className="inline-block w-2.5 h-2.5 rounded-full bg-white/20"></span>
                                <span className="inline-block w-2.5 h-2.5 rounded-full bg-white/20"></span>
                                <span className="inline-block w-2.5 h-2.5 rounded-full bg-white/20"></span>
                            </div>
                            <div className="visual-address flex-1 bg-white/5 rounded pl-3 py-1 flex items-center text-xs text-slate-400 overflow-hidden text-ellipsis whitespace-nowrap">crosspost.ai/dashboard</div>
                        </div>
                        <div className="visual-body p-4 sm:p-8 lg:p-12 flex flex-col items-center gap-6 sm:gap-8 bg-gradient-to-b from-slate-800/30 to-transparent">
                            <div className="upload-card bg-[#151921] border border-white/5 rounded-xl p-3 sm:p-4 flex items-center gap-3 sm:gap-4 w-full max-w-[320px] shadow-lg relative z-10 transition-transform hover:-translate-y-1">
                                <div className="folder-icon shrink-0"><Play size={24} className="text-[#5E6AD2]" /></div>
                                <div className="file-info flex-1 min-w-0">
                                    <div className="file-name text-sm font-medium truncate text-white">My_Vlog_Final.mp4</div>
                                    <div className="file-status text-xs text-slate-400 mt-0.5">Processing...</div>
                                </div>
                                <div className="progress-bar w-10 sm:w-16 h-1.5 bg-white/10 rounded-full overflow-hidden shrink-0"><div className="progress-fill h-full bg-[#5E6AD2] w-1/2"></div></div>
                            </div>

                            <div className="distribution-lines hidden sm:block relative w-0.5 h-10 bg-white/10">
                                <div className="absolute top-10 left-[-100px] w-[202px] h-0.5 bg-white/10"></div>
                                <div className="absolute top-10 left-[0px] w-0.5 h-6 bg-white/10"></div>
                                <div className="absolute top-10 left-[-100px] w-0.5 h-6 bg-white/10"></div>
                                <div className="absolute top-10 right-[-100px] w-0.5 h-6 bg-white/10"></div>
                            </div>
                            <div className="distribution-lines block sm:hidden relative w-0.5 h-6 bg-white/10" />

                            <div className="platform-grid flex flex-col sm:grid sm:grid-cols-3 gap-3 sm:gap-4 sm:w-auto w-full max-w-[320px]">
                                <div className="platform-item flex items-center justify-between sm:justify-center gap-2 px-4 py-3 sm:py-2.5 rounded-lg bg-white/5 border border-white/5 text-sm font-medium w-full">
                                    <div className="flex items-center gap-2"><Youtube size={18} className="text-[#FF0000]" /> <span>YouTube</span></div> <CheckCircle2 size={16} className="text-[#33C689]" />
                                </div>
                                <div className="platform-item flex items-center justify-between sm:justify-center gap-2 px-4 py-3 sm:py-2.5 rounded-lg bg-white/5 border border-white/5 text-sm font-medium w-full">
                                    <div className="flex items-center gap-2"><Instagram size={18} className="text-[#E4405F]" /> <span>Instagram</span></div> <div className="w-4 h-4 rounded-full border-2 border-slate-500 border-t-white animate-spin"></div>
                                </div>
                                <div className="platform-item flex items-center justify-between sm:justify-center gap-2 px-4 py-3 sm:py-2.5 rounded-lg bg-white/5 border border-white/5 text-sm font-medium w-full">
                                    <div className="flex items-center gap-2"><Linkedin size={18} className="text-[#0A66C2]" /> <span>LinkedIn</span></div> <div className="w-4 h-4 rounded-full border-2 border-slate-500 border-t-white animate-spin"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </ScrollReveal>
            </section>



            {/* Problem Section */}
            <section className="problem-section px-4 sm:px-6 w-full max-w-6xl mx-auto">
                <ScrollReveal>
                    <div className="section-header text-center w-full">
                        <div className="section-eyebrow text-xs sm:text-sm">Sound familiar?</div>
                        <h2 className="text-3xl sm:text-4xl md:text-5xl">The creator's biggest <span className="text-gradient-primary">time-waster</span></h2>
                        <p className="text-base sm:text-lg px-2">Every creator with multiple channels runs into the same wall.</p>
                    </div>
                </ScrollReveal>
                <ScrollReveal delay={100}>
                    <div className="problem-grid flex flex-col sm:grid sm:grid-cols-2 gap-4 mt-8">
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
                    <div className="problem-solution-line text-sm sm:text-base p-4 sm:p-6 text-center mt-8">
                        CrossPost AI automates all of this — so you never do it manually again.
                    </div>
                </ScrollReveal>
            </section>

            {/* How it Works */}
            <section className="how-it-works-section px-4 sm:px-6 w-full max-w-6xl mx-auto">
                <ScrollReveal>
                    <div className="section-header text-center">
                        <div className="section-eyebrow text-xs sm:text-sm">Simple &amp; Fast</div>
                        <h2 className="text-3xl sm:text-4xl md:text-5xl">How <span className="text-gradient-primary">CrossPost AI</span> Works</h2>
                    </div>
                </ScrollReveal>
                <div className="hiw-steps flex flex-col md:flex-row items-center gap-8 md:gap-0 mt-8 w-full">
                    <ScrollReveal delay={100} className="hiw-step flex-1 px-4 text-center">
                        <div className="hiw-step-num mx-auto">1</div>
                        <div className="hiw-step-icon mx-auto"><Youtube size={28} /></div>
                        <h3 className="text-lg sm:text-xl">Connect your YouTube channels</h3>
                        <p className="text-sm sm:text-base">Securely connect your YouTube channels via OAuth. No passwords stored.</p>
                    </ScrollReveal>
                    <div className="hiw-connector hidden md:block h-px bg-white/10 flex-1 mx-4" />
                    <ScrollReveal delay={200} className="hiw-step flex-1 px-4 text-center">
                        <div className="hiw-step-num mx-auto">2</div>
                        <div className="hiw-step-icon mx-auto"><UploadIcon size={28} /></div>
                        <h3 className="text-lg sm:text-xl">Upload your video once</h3>
                        <p className="text-sm sm:text-base">Drag &amp; drop your video and add the title once.</p>
                    </ScrollReveal>
                    <div className="hiw-connector hidden md:block h-px bg-white/10 flex-1 mx-4" />
                    <ScrollReveal delay={300} className="hiw-step flex-1 px-4 text-center">
                        <div className="hiw-step-num mx-auto">3</div>
                        <div className="hiw-step-icon mx-auto"><CheckCircle2 size={28} /></div>
                        <h3 className="text-lg sm:text-xl">Published to all instantly</h3>
                        <p className="text-sm sm:text-base">CrossPost AI successfully posts to all connected YouTube channels simultaneously.</p>
                    </ScrollReveal>
                </div>
            </section>



            {/* What You Can Do Today */}
            <section className="today-section px-4 sm:px-6 w-full max-w-6xl mx-auto">
                <ScrollReveal>
                    <div className="section-header text-center">
                        <div className="section-eyebrow text-xs sm:text-sm">Available now</div>
                        <h2 className="text-3xl sm:text-4xl md:text-5xl">What you can do <span className="text-gradient-primary">today</span></h2>
                    </div>
                </ScrollReveal>
                <div className="today-grid flex flex-col sm:grid sm:grid-cols-2 gap-4 sm:gap-6 mt-8">
                    {[
                        { Icon: Youtube, title: 'Connect multiple YouTube channels', desc: 'Securely connect and manage all your YouTube channels from one dashboard.', delay: 100 },
                        { Icon: UploadIcon, title: 'Upload once, publish to all channels', desc: 'Push videos to every connected YouTube channel automatically.', delay: 200 },
                        { Icon: Zap, title: 'Automatic Short Detection', desc: 'Automatically detects Shorts vs Long videos.', delay: 300 },
                        { Icon: BarChart3, title: 'Simple Creator Dashboard', desc: 'See all your channel uploads and status in one clean layout.', delay: 400 },
                    ].map(({ Icon, title, desc, delay }) => (
                        <ScrollReveal key={title} delay={delay} className="today-card glass-panel">
                            <span className="today-check"><CheckCircle2 size={15} /></span>
                            <div className="icon-box"><Icon size={22} /></div>
                            <h3 className="text-lg sm:text-xl">{title}</h3>
                            <p className="text-sm sm:text-base">{desc}</p>
                        </ScrollReveal>
                    ))}
                </div>

                {/* Coming Soon features */}
                <ScrollReveal delay={200} className="flex justify-center mt-8">
                    <div className="coming-soon-features w-full max-w-3xl flex flex-col items-center">
                        <div className="csf-header text-sm sm:text-base mb-4">
                            <Rocket size={15} />
                            Coming Soon
                        </div>
                        <div className="csf-grid flex flex-col sm:flex-row flex-wrap justify-center gap-3 sm:gap-4 w-full">
                            {[
                                { Icon: Instagram, text: 'Instagram publishing' },
                                { Icon: Linkedin, text: 'LinkedIn video publishing' },
                                { Icon: Calendar, text: 'Multi-platform scheduling' },
                            ].map(({ Icon, text }) => (
                                <div key={text} className="csf-item flex items-center justify-center gap-2 p-3 bg-white/5 rounded-lg border border-white/5 flex-1 min-w-[200px] text-sm sm:text-base">
                                    <Icon size={14} />
                                    <span>{text}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </ScrollReveal>
            </section>

            {/* Key Benefits */}
            <section className="benefits-section px-4 sm:px-6 w-full max-w-6xl mx-auto">
                <ScrollReveal>
                    <div className="section-header text-center">
                        <div className="section-eyebrow text-xs sm:text-sm">Why creators love it</div>
                        <h2 className="text-3xl sm:text-4xl md:text-5xl">Why creators love <span className="text-gradient-primary">CrossPost AI</span></h2>
                    </div>
                </ScrollReveal>
                <div className="benefits-grid flex flex-col sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mt-8">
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
            <section className="founder-section px-4 sm:px-6 w-full mt-24">
                <ScrollReveal>
                    <div className="founder-content flex flex-col sm:flex-row items-center gap-6 sm:gap-10 p-6 sm:p-10 rounded-2xl bg-[#151921] border border-white/5 w-full max-w-4xl mx-auto text-center sm:text-left">
                        <div className="founder-photo-col shrink-0">
                            <img src="/founder.png?v=1" alt="Arush Dwivedi" className="founder-img w-24 h-24 sm:w-32 sm:h-32 rounded-full border border-white/10" />
                        </div>
                        <div className="founder-text-col">
                            <p className="founder-message text-lg sm:text-xl font-medium italic text-slate-300 mb-4 h-auto">
                                "I built CrossPost AI because I was spending more time uploading than creating. Now I publish to all my channels in one click."
                            </p>
                            <div className="founder-identity flex flex-col gap-1">
                                <span className="founder-name text-white font-bold text-base sm:text-lg">Arush Dwivedi</span>
                                <span className="founder-role text-slate-500 text-sm">Founder, CrossPost AI</span>
                            </div>
                        </div>
                    </div>
                </ScrollReveal>
            </section>

            {/* CTA Section */}
            <section className="cta-section px-4 sm:px-6 py-20 mt-12 w-full text-center">
                <ScrollReveal>
                    <div className="cta-content flex flex-col items-center max-w-3xl mx-auto">
                        <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4">Start publishing faster today.</h2>
                        <p className="text-base sm:text-lg text-slate-400 mb-8 px-2 max-w-xl text-center">Be among the first creators using CrossPost AI. Free forever during beta.</p>
                        <button onClick={handleGetStarted} className="btn-cta bg-white text-black hover:bg-slate-200 px-6 sm:px-8 py-3 rounded-full font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors w-full sm:w-auto">
                            <Youtube size={20} className="text-red-500" /> Join the Free Beta <ChevronRight size={20} />
                        </button>
                    </div>
                </ScrollReveal>
            </section>

            {/* Footer */}
            <footer className="footer px-4 sm:px-6 py-8 sm:py-12 border-t border-white/5 w-full">
                <div className="footer-tagline text-lg sm:text-xl font-medium text-slate-400 text-center mb-12">
                    Upload once → publish to all your YouTube channels.
                </div>
                <div className="footer-content max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-start gap-10">
                    <div className="footer-brand flex flex-col gap-2">
                        <div className="logo-text font-bold text-lg text-white">CrossPost AI</div>
                        <p className="text-slate-500 text-sm">© 2026 CrossPost AI. All rights reserved.</p>
                    </div>

                    {/* Roadmap preview */}
                    <div className="footer-roadmap flex flex-col gap-3">
                        <div className="roadmap-heading text-sm font-semibold text-slate-300 flex items-center gap-2"><Sparkles size={12} className="text-[#5E6AD2]" /> Coming Soon</div>
                        <ul className="roadmap-list text-sm text-slate-500 flex flex-col gap-2">
                            <li className="flex items-center gap-2"><Instagram size={12} /> Instagram Reels</li>
                            <li className="flex items-center gap-2"><Linkedin size={12} /> LinkedIn Video Publishing</li>
                            <li className="flex items-center gap-2"><Zap size={12} /> Multi-platform Scheduling</li>
                        </ul>
                    </div>

                    <div className="footer-links flex flex-col sm:flex-row gap-4 sm:gap-6 text-sm text-slate-400">
                        <Link to="/about" className="hover:text-white transition-colors">About</Link>
                        <Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
                        <Link to="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
                        <Link to="/contact" className="hover:text-white transition-colors">Contact</Link>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default LandingPage;
