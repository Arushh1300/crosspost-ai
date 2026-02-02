import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import './Auth.css';

const Login = () => {
    const navigate = useNavigate();
    const { login } = useAuth();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({ email: '', password: '' });

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await login(formData.email, formData.password);
            // Navigation handled by router/protected route logic naturally, but let's push
            navigate('/dashboard');
        } catch (error) {
            console.error(error);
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
