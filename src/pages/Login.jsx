import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config';
import { Link, useNavigate } from 'react-router-dom';
import './Auth.css';

const Login = () => {
    const navigate = useNavigate();
    const { login, loginWithDemo } = useAuth();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({ email: '', password: '' });
    const [error, setError] = useState(null);

    useEffect(() => {
        const checkSession = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
                navigate('/dashboard');
            }
        };
        checkSession();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (session) {
                navigate('/dashboard');
            }
        });

        return () => subscription.unsubscribe();
    }, [navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            await login(formData.email, formData.password);
            window.location.href = '/dashboard';
        } catch (error) {
            console.error(error);
            setError(error.message || 'Failed to sign in');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-split-layout">
            {/* Left Side - Brand */}
            <div className="auth-left">
                <div className="brand-container">
                    <div style={{ width: 24, height: 24, background: '#6366f1', borderRadius: 6 }}></div>
                    Crosspost AI
                </div>
                <div className="brand-quote">
                    <h1>Upload once.<br />Publish everywhere.</h1>
                    <p>Join thousands of creators who save 10+ hours a week with our intelligent distribution engine.</p>
                </div>
                <div style={{ opacity: 0.5, fontSize: '0.8rem' }}>© 2026 Crosspost AI Inc.</div>
            </div>

            {/* Right Side - Form */}
            <div className="auth-right">
                <div className="auth-box">
                    <div className="auth-header">
                        <h2>Welcome back</h2>
                        <p>Sign in to your account</p>
                    </div>

                    {error && (
                        <div style={{
                            padding: '10px',
                            background: 'rgba(239, 68, 68, 0.1)',
                            border: '1px solid rgba(239, 68, 68, 0.2)',
                            color: '#EF4444',
                            borderRadius: '6px',
                            marginBottom: '1rem',
                            fontSize: '0.9rem'
                        }}>
                            {error}
                            <button
                                onClick={loginWithDemo}
                                style={{
                                    marginTop: '8px',
                                    padding: '4px 8px',
                                    background: 'rgba(239, 68, 68, 0.1)',
                                    color: '#EF4444',
                                    border: '1px solid currentColor',
                                    borderRadius: '4px',
                                    fontSize: '0.8rem',
                                    cursor: 'pointer',
                                    width: '100%'
                                }}
                            >
                                Continue in Demo Mode
                            </button>
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label className="form-label" htmlFor="email">Work Email</label>
                            <input
                                className="form-input"
                                id="email"
                                type="email"
                                placeholder="name@company.com"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label className="form-label" htmlFor="password">Password</label>
                            <input
                                className="form-input"
                                id="password"
                                type="password"
                                placeholder="••••••••"
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className="btn-primary-auth"
                            disabled={loading}
                        >
                            {loading ? 'Signing in...' : 'Sign In'}
                        </button>
                    </form>

                    <div className="auth-footer">
                        Don't have an account? <Link to="/signup">Create one</Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
