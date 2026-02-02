import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './Settings.css';

const Settings = () => {
    const { user } = useAuth();
    const { showToast } = useToast();
    const [formData, setFormData] = useState({
        name: user?.name || 'Arush',
        email: user?.email || 'arush@example.com',
        company: 'Crosspost AI',
        role: 'Content Creator'
    });

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        // Simulate API save
        setTimeout(() => {
            showToast('Profile updated successfully', 'success');
        }, 500);
    };

    return (
        <div className="settings-container">
            <div className="settings-header">
                <h1>Settings</h1>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="settings-section">
                    <h2 className="section-title">Profile</h2>

                    <div className="avatar-section">
                        <div className="avatar-large">
                            {formData.name.charAt(0)}
                        </div>
                        <div className="avatar-actions">
                            <button type="button" className="btn-secondary">Change Avatar</button>
                            <button type="button" className="btn-secondary" style={{ color: 'var(--error)', borderColor: 'var(--border-color)' }}>Remove</button>
                        </div>
                    </div>

                    <div className="form-grid">
                        <div className="input-grouo">
                            <label className="input-label">Full Name</label>
                            <input
                                type="text"
                                name="name"
                                className="settings-input"
                                value={formData.name}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="input-grouo">
                            <label className="input-label">Email Address</label>
                            <input
                                type="email"
                                name="email"
                                className="settings-input"
                                value={formData.email}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                            <div className="input-grouo">
                                <label className="input-label">Company</label>
                                <input
                                    type="text"
                                    name="company"
                                    className="settings-input"
                                    value={formData.company}
                                    onChange={handleChange}
                                />
                            </div>
                            <div className="input-grouo">
                                <label className="input-label">Role</label>
                                <input
                                    type="text"
                                    name="role"
                                    className="settings-input"
                                    value={formData.role}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="settings-section">
                    <h2 className="section-title">Preferences</h2>
                    <div className="input-grouo">
                        <label className="input-label">Timezone</label>
                        <select className="settings-input">
                            <option>Pacific Time (PT)</option>
                            <option>Eastern Time (ET)</option>
                            <option>Greenwich Mean Time (GMT)</option>
                            <option>India Standard Time (IST)</option>
                        </select>
                    </div>
                </div>

                <button type="submit" className="btn-save">Save Changes</button>
            </form>
        </div>
    );
};

export default Settings;
