/**
 * LimitReachedModal — Beta Limit Popup
 *
 * Shown when the user tries to upload a video and has hit their free-beta cap.
 * Completely self-contained: accepts `onClose` + renders the full overlay.
 */
import React, { useEffect, useRef } from 'react';
import { X, Rocket, Sparkles } from 'lucide-react';
import './LimitReachedModal.css';

const EARLY_ACCESS_URL = 'https://forms.gle/crosspostai-early-access'; // ← replace with your actual URL

const LimitReachedModal = ({ onClose }) => {
    const overlayRef = useRef(null);

    // Close on Escape key
    useEffect(() => {
        const handleKey = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [onClose]);

    // Close on backdrop click
    const handleBackdropClick = (e) => {
        if (e.target === overlayRef.current) onClose();
    };

    return (
        <div
            id="limit-reached-modal-overlay"
            className="lrm-overlay"
            ref={overlayRef}
            onClick={handleBackdropClick}
            role="dialog"
            aria-modal="true"
            aria-labelledby="lrm-title"
        >
            <div className="lrm-card">
                {/* Close button */}
                <button
                    id="limit-reached-close-btn"
                    className="lrm-close"
                    onClick={onClose}
                    aria-label="Close"
                >
                    <X size={18} />
                </button>

                {/* Icon */}
                <div className="lrm-icon-wrap">
                    <div className="lrm-icon-glow" />
                    <Rocket size={36} className="lrm-icon" />
                </div>

                {/* Title */}
                <h2 id="lrm-title" className="lrm-title">
                    Limit Reached 🚀
                </h2>

                {/* Message */}
                <p className="lrm-message">
                    You've used all your free beta uploads.<br />
                    We're working on paid plans. Stay tuned!
                </p>

                {/* Sparkle accent */}
                <div className="lrm-sparkle-row">
                    <Sparkles size={14} className="lrm-sparkle-icon" />
                    <span>Paid plans launching soon with unlimited uploads</span>
                    <Sparkles size={14} className="lrm-sparkle-icon" />
                </div>

                {/* CTAs */}
                <div className="lrm-actions">
                    <a
                        id="limit-reached-early-access-btn"
                        href={EARLY_ACCESS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="lrm-btn-primary"
                    >
                        Join Early Access
                    </a>
                    <button
                        id="limit-reached-close-secondary-btn"
                        className="lrm-btn-secondary"
                        onClick={onClose}
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LimitReachedModal;
