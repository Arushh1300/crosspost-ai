import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    UploadCloud, X, FileVideo, Youtube, ArrowRight,
    CheckCircle2, AlertCircle, ExternalLink, Tag, Lock,
    Globe, EyeOff, ChevronDown, RefreshCw, Users
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useYouTubeToken } from '../hooks/useYouTubeToken';
import { checkUploadLimit } from '../services/tokenManager';
import './YouTubeUpload.css';

// ── Backend base URL ─────────────────────────────────────────────────────────
const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:8081';

const PRIVACY_OPTIONS = [
    { value: 'public',    label: 'Public',    icon: Globe,   desc: 'Anyone can search for and view' },
    { value: 'unlisted',  label: 'Unlisted',  icon: EyeOff,  desc: 'Anyone with the link can view' },
    { value: 'private',   label: 'Private',   icon: Lock,    desc: 'Only you can view' },
];

const YouTubeUpload = () => {
    const { user }       = useAuth();
    const { showToast }  = useToast();
    const { getValidToken, refreshError, reconnectRequired } = useYouTubeToken();
    const fileInputRef = useRef(null);

    // ── Channel state ──────────────────────────────────────────────────────────
    const [channels, setChannels]               = useState([]);
    const [selectedChannel, setSelectedChannel] = useState(null);
    const [channelsLoading, setChannelsLoading] = useState(true);
    const [channelDropdownOpen, setChannelDropdownOpen] = useState(false);

    // ── File + view state ──────────────────────────────────────────────────────
    const [file, setFile]         = useState(null);
    const [viewState, setViewState] = useState('IDLE'); // IDLE | FORM | UPLOADING | SUCCESS | ERROR

    // ── Form state ─────────────────────────────────────────────────────────────
    const [title, setTitle]             = useState('');
    const [description, setDescription] = useState('');
    const [tags, setTags]               = useState('');
    const [privacy, setPrivacy]         = useState('private');

    // ── Upload state ───────────────────────────────────────────────────────────
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadedVideoId, setUploadedVideoId] = useState(null);
    const [uploadError, setUploadError]       = useState(null);
    const xhrRef = useRef(null);

    // ── Load all connected YouTube channels for this user ──────────────────────
    useEffect(() => {
        const loadChannels = async () => {
            if (!user) return;
            try {
                const { data, error } = await supabase
                    .from('connected_accounts')
                    .select('*')
                    .eq('user_id', user.id)
                    .eq('platform', 'youtube')
                    .order('created_at', { ascending: true });

                if (error) throw error;

                const rows = data ?? [];
                setChannels(rows);
                // Auto-select first channel
                if (rows.length > 0) setSelectedChannel(rows[0]);
            } catch (err) {
                console.error('[YouTubeUpload] Error loading channels:', err);
                showToast('Failed to load YouTube channels', 'error');
            } finally {
                setChannelsLoading(false);
            }
        };
        loadChannels();
    }, [user]);

    // Cleanup XHR on unmount
    useEffect(() => () => xhrRef.current?.abort(), []);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handler = (e) => {
            if (!e.target.closest('.yt-channel-selector')) {
                setChannelDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // ── File handlers ──────────────────────────────────────────────────────────
    const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); };

    const handleDrop = (e) => {
        e.preventDefault(); e.stopPropagation();
        const f = e.dataTransfer.files?.[0];
        if (f) selectFile(f);
    };

    const handleFileSelect = (e) => {
        const f = e.target.files?.[0];
        if (f) selectFile(f);
    };

    const selectFile = (f) => {
        if (!f.type.startsWith('video/')) {
            showToast('Please select a video file', 'error');
            return;
        }
        setFile(f);
        setViewState('FORM');
        setUploadError(null);
        setUploadedVideoId(null);
        setTitle(f.name.replace(/\.[^/.]+$/, ''));
    };

    const removeFile = () => {
        setFile(null);
        setViewState('IDLE');
        setTitle(''); setDescription(''); setTags(''); setPrivacy('private');
        setUploadProgress(0); setUploadError(null); setUploadedVideoId(null);
    };

    // ── Upload ─────────────────────────────────────────────────────────────────
    const handleUpload = async () => {
        if (!file || !title.trim()) {
            showToast('Please provide a title for your video', 'error');
            return;
        }
        if (!selectedChannel) {
            showToast('Please select a YouTube channel', 'error');
            return;
        }

        setViewState('UPLOADING');
        setUploadProgress(0);
        setUploadError(null);

        // ── Step 0: Pre-flight upload limit check ────────────────────────────
        // Non-destructive read — does NOT deduct credits yet
        try {
            const { isLimitReached, uploadsUsed, uploadsLimit } = await checkUploadLimit(user.id);
            if (isLimitReached) {
                setUploadError(`You've reached your upload limit (${uploadsUsed}/${uploadsLimit}). Upgrade your plan to continue.`);
                setViewState('ERROR');
                return;
            }
        } catch (e) {
            console.warn('[YouTubeUpload] Could not check limit — proceeding.', e);
        }

        const tagArray = tags.split(',').map(t => t.trim()).filter(Boolean);

        try {
            // ── Step 1: Get resumable upload URI via backend ─────────────────
            // The backend handles token validation, refresh, and retry-on-401.
            // Credits are NOT deducted here.
            const initiateRes = await fetch(`${SERVER_URL}/api/youtube/initiate-upload`, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId:      user.id,
                    accountId:   selectedChannel.id,
                    title:       title.trim(),
                    description: description.trim(),
                    tags:        tagArray,
                    privacy,
                    fileSize:    file.size,
                    fileType:    file.type,
                }),
            });

            const initiateData = await initiateRes.json();

            if (!initiateRes.ok || initiateData.error) {
                const code = initiateData.code ?? '';
                const msg  = initiateData.error ?? 'Failed to start upload.';

                if (code === 'RECONNECT_REQUIRED') {
                    setUploadError('Your YouTube authorization has expired. Please reconnect your channel.');
                } else if (code === 'LIMIT_REACHED') {
                    setUploadError(msg);
                } else if (code === 'QUOTA_EXCEEDED') {
                    setUploadError('YouTube API daily quota exceeded. Please try again tomorrow.');
                } else {
                    setUploadError(msg);
                }
                setViewState('ERROR');
                return;
            }

            const uploadUri = initiateData.uploadUri;
            if (!uploadUri) {
                setUploadError('Failed to get upload URI from YouTube.');
                setViewState('ERROR');
                return;
            }

            // ── Step 2: Stream video bytes to YouTube (client-side XHR) ─────
            // No credits deducted until this succeeds.
            await uploadWithProgress(uploadUri);

        } catch (err) {
            console.error('[YouTubeUpload] Upload error:', err);
            setUploadError('An unexpected error occurred during upload.');
            setViewState('ERROR');
        }
    };

    const uploadWithProgress = (uploadUri) =>
        new Promise((resolve) => {
            const xhr       = new XMLHttpRequest();
            xhrRef.current  = xhr;

            xhr.open('PUT', uploadUri, true);
            xhr.setRequestHeader('Content-Type', file.type);

            xhr.upload.onprogress = (e) => {
                if (e.lengthComputable) {
                    setUploadProgress(Math.round((e.loaded / e.total) * 100));
                }
            };

            xhr.onload = async () => {
                xhrRef.current = null;
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const data    = JSON.parse(xhr.responseText);
                        const videoId = data.id;
                        setUploadedVideoId(videoId);

                        // ── Confirm upload + deduct credit ───────────────────
                        // Credits are ONLY deducted here — after YouTube confirmed the upload.
                        // This prevents incorrect deductions on upload failure.
                        try {
                            await fetch(`${SERVER_URL}/api/youtube/confirm-upload`, {
                                method:  'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    userId:      user.id,
                                    accountId:   selectedChannel?.id,
                                    videoId,
                                    title:       title.trim(),
                                    description: description.trim(),
                                    privacy,
                                    channelId:   selectedChannel?.channel_id,
                                }),
                            });
                        } catch (confirmErr) {
                            // Non-fatal — video is live; credit deduction failed
                            // Will be retried / reviewed manually
                            console.warn('[YouTubeUpload] confirm-upload call failed (non-fatal):', confirmErr);
                        }

                        setViewState('SUCCESS');
                        showToast('Video uploaded to YouTube! 🎉', 'success');
                    } catch {
                        setUploadError('Upload completed but failed to parse response.');
                        setViewState('ERROR');
                    }
                } else {
                    let msg = 'Upload failed.';
                    try {
                        const errData = JSON.parse(xhr.responseText);
                        msg = errData?.error?.message ?? msg;
                        if (xhr.status === 401) msg = 'YouTube token expired. Please reconnect your channel.';
                        if (xhr.status === 403) msg = 'YouTube API quota exceeded. Try again later.';
                    } catch { /* ignore */ }
                    // ❌ No credit deduction on failure
                    setUploadError(msg);
                    setViewState('ERROR');
                }
                resolve();
            };

            xhr.onerror  = () => { xhrRef.current = null; setUploadError('Network error during upload.'); setViewState('ERROR'); resolve(); };
            xhr.onabort  = () => { xhrRef.current = null; setUploadError('Upload was cancelled.');        setViewState('ERROR'); resolve(); };

            xhr.send(file);
        });

    // saveVideoRecord is now handled by the backend /api/youtube/confirm-upload

    const cancelUpload  = () => xhrRef.current?.abort();
    const resetForm     = () => { removeFile(); setChannelDropdownOpen(false); };

    // ── Render ─────────────────────────────────────────────────────────────────
    if (channelsLoading) {
        return (
            <div className="yt-upload-wrapper">
                <div className="yt-upload-loading">
                    <RefreshCw size={20} className="spin-icon" />
                    Loading channels…
                </div>
            </div>
        );
    }

    if (channels.length === 0) {
        return (
            <div className="yt-upload-wrapper">
                <div className="yt-upload-header">
                    <div className="yt-upload-header-icon"><Youtube size={24} color="#FF0000" /></div>
                    <h1>Upload to YouTube</h1>
                    <p>Publish videos directly to your YouTube channels</p>
                </div>
                <div className="yt-upload-not-connected">
                    <div className="yt-nc-icon-ring"><Youtube size={36} /></div>
                    <h3>Connect a YouTube channel to start uploading.</h3>
                    <p>Link your Google account to publish videos directly from CrossPost AI.</p>
                    <Link to="/dashboard/accounts">
                        <button className="btn-connect-yt">
                            <Youtube size={18} />
                            Connect YouTube
                        </button>
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="yt-upload-wrapper">
            {/* Header */}
            <div className="yt-upload-header">
                <div className="yt-upload-header-icon"><Youtube size={24} color="#FF0000" /></div>
                <h1>Upload to YouTube</h1>
                <p>Publish videos directly to your YouTube channel</p>
            </div>

            {/* Channel Selector — always visible */}
            <div className="yt-channel-selector">
                <label className="yt-channel-label">
                    <Users size={14} />
                    Upload to
                </label>
                <div
                    className={`yt-channel-dropdown-trigger ${channelDropdownOpen ? 'open' : ''}`}
                    onClick={() => setChannelDropdownOpen(o => !o)}
                >
                    {selectedChannel ? (
                        <div className="yt-channel-selected-info">
                            {selectedChannel.channel_thumbnail ? (
                                <img
                                    src={selectedChannel.channel_thumbnail}
                                    alt={selectedChannel.channel_name}
                                    className="yt-channel-thumb"
                                />
                            ) : (
                                <div className="yt-channel-thumb-placeholder">
                                    <Youtube size={14} />
                                </div>
                            )}
                            <span className="yt-channel-name">
                                {selectedChannel.channel_name ?? 'YouTube Channel'}
                            </span>
                        </div>
                    ) : (
                        <span className="yt-channel-placeholder">Select a channel…</span>
                    )}
                    <ChevronDown size={16} className={`yt-chevron ${channelDropdownOpen ? 'rotated' : ''}`} />
                </div>

                {channelDropdownOpen && (
                    <div className="yt-channel-dropdown-menu">
                        {channels.map(ch => (
                            <div
                                key={ch.id}
                                className={`yt-channel-option ${selectedChannel?.id === ch.id ? 'active' : ''}`}
                                onClick={() => { setSelectedChannel(ch); setChannelDropdownOpen(false); }}
                            >
                                {ch.channel_thumbnail ? (
                                    <img src={ch.channel_thumbnail} alt={ch.channel_name} className="yt-channel-thumb" />
                                ) : (
                                    <div className="yt-channel-thumb-placeholder"><Youtube size={14} /></div>
                                )}
                                <span>{ch.channel_name ?? 'YouTube Channel'}</span>
                                {selectedChannel?.id === ch.id && (
                                    <CheckCircle2 size={14} className="yt-option-check" />
                                )}
                            </div>
                        ))}
                        <Link to="/dashboard/accounts" className="yt-add-channel-link">
                            + Add another channel
                        </Link>
                    </div>
                )}
            </div>

            {/* IDLE: Drop zone */}
            {viewState === 'IDLE' && (
                <div
                    className="yt-drop-zone"
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current.click()}
                >
                    <div className="yt-drop-icon"><UploadCloud size={32} /></div>
                    <div className="yt-drop-title">Drag & drop your video</div>
                    <div className="yt-drop-subtitle">or click to browse · MP4, MOV, AVI, WMV</div>
                    <input type="file" ref={fileInputRef} style={{ display: 'none' }}
                        accept="video/*" onChange={handleFileSelect} />
                </div>
            )}

            {/* FORM */}
            {viewState === 'FORM' && (
                <>
                    <div className="yt-file-preview">
                        <div className="yt-file-thumb"><FileVideo size={22} /></div>
                        <div className="yt-file-info">
                            <div className="yt-file-name">{file?.name}</div>
                            <div className="yt-file-size">{(file?.size / (1024 * 1024)).toFixed(1)} MB</div>
                        </div>
                        <div className="yt-file-actions">
                            <button className="btn-text-yt" onClick={() => fileInputRef.current.click()}>Replace</button>
                            <button className="btn-text-yt danger" onClick={removeFile}><X size={16} /></button>
                        </div>
                        <input type="file" ref={fileInputRef} style={{ display: 'none' }}
                            accept="video/*" onChange={handleFileSelect} />
                    </div>

                    <div className="yt-form">
                        <div className="yt-form-group">
                            <label className="yt-form-label">Title <span className="required">*</span></label>
                            <input type="text" className="yt-form-input" placeholder="Enter video title…"
                                value={title} onChange={e => setTitle(e.target.value)} maxLength={100} />
                            <div className="yt-char-count">{title.length}/100</div>
                        </div>

                        <div className="yt-form-group">
                            <label className="yt-form-label">Description</label>
                            <textarea className="yt-form-textarea" placeholder="Tell viewers about your video…"
                                value={description} onChange={e => setDescription(e.target.value)}
                                maxLength={5000} rows={4} />
                            <div className="yt-char-count">{description.length}/5000</div>
                        </div>

                        <div className="yt-form-group">
                            <label className="yt-form-label"><Tag size={14} /> Tags</label>
                            <input type="text" className="yt-form-input"
                                placeholder="gaming, tutorial, vlog (comma separated)"
                                value={tags} onChange={e => setTags(e.target.value)} />
                            <div className="yt-form-hint">Separate tags with commas</div>
                        </div>

                        <div className="yt-form-group">
                            <label className="yt-form-label"><Lock size={14} /> Privacy</label>
                            <div className="yt-privacy-grid">
                                {PRIVACY_OPTIONS.map(opt => {
                                    const Icon = opt.icon;
                                    return (
                                        <div key={opt.value}
                                            className={`yt-privacy-card ${privacy === opt.value ? 'selected' : ''}`}
                                            onClick={() => setPrivacy(opt.value)}>
                                            <div className="yt-privacy-icon"><Icon size={18} /></div>
                                            <div className="yt-privacy-label">{opt.label}</div>
                                            <div className="yt-privacy-desc">{opt.desc}</div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="yt-action-bar">
                            <button className="btn-cancel-yt" onClick={removeFile}>Cancel</button>
                            <button className="btn-upload-yt" onClick={handleUpload} disabled={!title.trim()}>
                                <Youtube size={18} />
                                Upload to {selectedChannel?.channel_name ?? 'YouTube'}
                                <ArrowRight size={16} />
                            </button>
                        </div>
                    </div>
                </>
            )}

            {/* UPLOADING */}
            {viewState === 'UPLOADING' && (
                <div className="yt-upload-progress-card">
                    <div className="yt-progress-header">
                        <Youtube size={24} color="#FF0000" />
                        <span>Uploading to {selectedChannel?.channel_name ?? 'YouTube'}…</span>
                    </div>
                    <div className="yt-progress-file-name">{file?.name}</div>
                    <div className="yt-progress-bar-track">
                        <div className="yt-progress-bar-fill" style={{ width: `${uploadProgress}%` }} />
                    </div>
                    <div className="yt-progress-info">
                        <span>{uploadProgress}% complete</span>
                        <span>{(file?.size / (1024 * 1024)).toFixed(1)} MB</span>
                    </div>
                    <button className="btn-cancel-upload" onClick={cancelUpload}>Cancel Upload</button>
                </div>
            )}

            {/* SUCCESS */}
            {viewState === 'SUCCESS' && (
                <div className="yt-success-card">
                    <div className="yt-success-icon-ring"><CheckCircle2 size={36} /></div>
                    <h2>Video Uploaded Successfully!</h2>
                    <p className="yt-success-title">{title}</p>
                    {uploadedVideoId && (
                        <a href={`https://www.youtube.com/watch?v=${uploadedVideoId}`}
                            target="_blank" rel="noopener noreferrer" className="yt-video-link">
                            <Youtube size={16} />
                            youtube.com/watch?v={uploadedVideoId}
                            <ExternalLink size={14} />
                        </a>
                    )}
                    <div className="yt-success-meta">
                        <span className={`yt-privacy-badge ${privacy}`}>
                            {privacy === 'public'   && <Globe size={12} />}
                            {privacy === 'unlisted' && <EyeOff size={12} />}
                            {privacy === 'private'  && <Lock size={12} />}
                            {privacy.charAt(0).toUpperCase() + privacy.slice(1)}
                        </span>
                    </div>
                    <button className="btn-upload-another" onClick={resetForm}>Upload Another Video</button>
                </div>
            )}

            {/* ERROR */}
            {viewState === 'ERROR' && (
                <div className="yt-error-card">
                    <div className="yt-error-icon-ring"><AlertCircle size={36} /></div>
                    <h2>Upload Failed</h2>
                    <p className="yt-error-message">{uploadError}</p>
                    <div className="yt-error-actions">
                        {(uploadError?.includes('reconnect') || reconnectRequired) && (
                            <Link to="/dashboard/accounts">
                                <button className="btn-connect-yt">Reconnect YouTube</button>
                            </Link>
                        )}
                        <button className="btn-upload-another" onClick={() => setViewState('FORM')}>
                            Try Again
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default YouTubeUpload;
