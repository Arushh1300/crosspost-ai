/**
 * UploadLimitBadge — Inline usage indicator
 *
 * Shows "Uploads left: N" as a compact badge strip.
 * Turns amber when only 1 upload remains, and red when limit is reached.
 *
 * Props:
 *   uploadsLeft    {number}
 *   uploadsLimit   {number}
 *   percentUsed    {number}  0–100
 *   isLimitReached {boolean}
 *   isLastUpload   {boolean}
 *   loading        {boolean}
 */
import React from 'react';
import { Zap, AlertTriangle, Lock } from 'lucide-react';
import './UploadLimitBadge.css';

const UploadLimitBadge = ({
    uploadsLeft,
    uploadsLimit,
    percentUsed,
    isLimitReached,
    isLastUpload,
    loading,
}) => {
    if (loading) return null;

    const variant = isLimitReached
        ? 'limit'
        : isLastUpload
            ? 'warning'
            : 'normal';

    const Icon = isLimitReached ? Lock : isLastUpload ? AlertTriangle : Zap;

    return (
        <div id="upload-limit-badge" className={`ulb-root ulb-${variant}`}>
            <div className="ulb-left">
                <Icon size={14} className="ulb-icon" />
                <span className="ulb-text">
                    {isLimitReached
                        ? 'Beta limit reached'
                        : isLastUpload
                            ? 'Only 1 upload remaining ⚡'
                            : `Uploads left: ${uploadsLeft}`}
                </span>
            </div>

            <div className="ulb-right">
                {/* Progress bar */}
                <div className="ulb-bar-track" title={`${uploadsLeft} of ${uploadsLimit} remaining`}>
                    <div
                        className="ulb-bar-fill"
                        style={{ width: `${percentUsed}%` }}
                    />
                </div>
                <span className="ulb-fraction">
                    {uploadsLimit - uploadsLeft}/{uploadsLimit}
                </span>
            </div>
        </div>
    );
};

export default UploadLimitBadge;
