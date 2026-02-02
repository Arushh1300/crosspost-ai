import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Youtube, Facebook, Linkedin, Instagram, FileVideo } from 'lucide-react';
import './ConnectedAccounts.css';

const ConnectedAccounts = () => {
    const { showToast } = useToast();
    const [accounts, setAccounts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processingId, setProcessingId] = useState(null);

    useEffect(() => {
        loadAccounts();
    }, []);

    const loadAccounts = async () => {
        try {
            const data = await api.getAccounts();
            setAccounts(data);
        } catch (error) {
            showToast('Failed to load accounts', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleToggle = async (platform) => {
        const isConnected = accounts.find(a => a.id === platform.id)?.connected;
        setProcessingId(platform.id);

        // Simulate API delay
        setTimeout(() => {
            const newStatus = !isConnected;

            setAccounts(prev => prev.map(acc =>
                acc.id === platform.id ? { ...acc, connected: newStatus } : acc
            ));

            showToast(
                newStatus ? `Connected to ${platform.name}` : `Disconnected from ${platform.name}`,
                newStatus ? 'success' : 'default'
            );
            setProcessingId(null);
        }, 800);
    };

    if (loading) return <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading accounts...</div>;

    const platforms = [
        { id: 'youtube', name: 'YouTube', icon: Youtube, manual: false },
        { id: 'instagram', name: 'Instagram', icon: Instagram, manual: true },
        { id: 'tiktok', name: 'TikTok', icon: FileVideo, manual: true },
        { id: 'facebook', name: 'Facebook', icon: Facebook, manual: false },
        { id: 'linkedin', name: 'LinkedIn', icon: Linkedin, manual: false },
    ];

    const hasConnections = accounts.some(a => a.connected);

    return (
        <div className="accounts-wrapper">
            <div className="accounts-page-header">
                <h1>Connected Accounts</h1>
                <p>Connect your social profiles to enable auto-publishing.</p>
            </div>

            <div className="accounts-list-container">
                {platforms.map(platform => {
                    const account = accounts.find(a => a.id === platform.id) || { connected: false };
                    const isConnected = account.connected;
                    const isProcessing = processingId === platform.id;
                    const Icon = platform.icon;

                    return (
                        <div key={platform.id} className="account-row-item">
                            <div className="account-meta">
                                <div className="platform-icon-box">
                                    <Icon size={20} />
                                </div>
                                <div className="account-text">
                                    <h3>
                                        {platform.name}
                                        {platform.manual && <span className="manual-tag">Manual Post</span>}
                                    </h3>
                                    <div className="account-status-text">
                                        <div className={`status-dot-small ${isConnected ? 'active' : 'inactive'}`} />
                                        {isConnected ? 'Connected' : 'Not connected'}
                                    </div>
                                </div>
                            </div>

                            <div className="account-action">
                                <button
                                    className={`btn-connect-toggle ${isConnected ? 'connected' : ''}`}
                                    onClick={() => handleToggle(platform)}
                                    disabled={isProcessing}
                                >
                                    {isProcessing ? 'Saving...' : (isConnected ? 'Disconnect' : 'Connect')}
                                </button>
                            </div>
                        </div>
                    );
                })}

                {!hasConnections && (
                    <div className="no-accounts-state">
                        No accounts connected. Link a platform to get started.
                    </div>
                )}
            </div>
        </div>
    );
};

export default ConnectedAccounts;
