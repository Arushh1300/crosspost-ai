import React from 'react';

/**
 * YouTubeCallback — lightweight landing page for the YouTube OAuth popup.
 *
 * Supabase redirects the popup here with tokens in the URL hash.
 * The parent window (ConnectedAccounts) polls this popup's URL,
 * extracts the provider_token, stores it, and closes the popup.
 *
 * This component simply shows a "connecting" status so the user
 * sees feedback while the token hand-off happens.
 */
const YouTubeCallback = () => {
    return (
        <div style={{
            height: '100vh',
            width: '100vw',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#0B0E14',
            color: '#94A3B8',
            flexDirection: 'column',
            gap: '1rem',
            fontFamily: 'Inter, system-ui, sans-serif',
        }}>
            <div style={{
                width: '32px',
                height: '32px',
                border: '3px solid rgba(255,255,255,0.1)',
                borderTop: '3px solid #5E6AD2',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
            }} />
            <div>Connecting YouTube...</div>
            <div style={{ fontSize: '0.8rem', opacity: 0.5 }}>
                This window will close automatically.
            </div>
            <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        </div>
    );
};

export default YouTubeCallback;
