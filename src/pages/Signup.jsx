import React, { useState } from 'react';
import { API_BASE_URL } from '../config';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import './Auth.css';

import { useAuth } from '../context/AuthContext';

const Signup = () => {
    const navigate = useNavigate();
    const { login } = useAuth();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({ name: '', email: '', password: '' });

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        // Simulate API call
        console.log(`Making request to: ${API_BASE_URL}/api/auth/signup`);

        try {
            // In a real app, we would call signup API here
            // Then log the user in
            await login(formData.email, formData.password);
            navigate('/dashboard');
        } catch (error) {
            console.error('Signup failed:', error);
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
                    <h1>Start your growth engine.</h1>
                    <p>Create your account today and start distributing your content to millions of viewers across all platforms.</p>
                </div>
                <div style={{ opacity: 0.5, fontSize: '0.8rem' }}>© 2026 Crosspost AI Inc.</div>
            </div>

            {/* Right Side - Form */}
            <div className="auth-right">
                <div className="auth-box">
                    <div className="auth-header">
                        <h2>Create an account</h2>
                        <p>Get started with a 14-day free trial</p>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label className="form-label" htmlFor="name">Full Name</label>
                            <input
                                className="form-input"
                                id="name"
                                type="text"
                                placeholder="John Doe"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                required
                            />
                        </div>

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
                            {loading ? 'Creating account...' : 'Create Account'}
                        </button>
                    </form>

                    <div className="auth-footer">
                        Already have an account? <Link to="/login">Sign in</Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Signup;
