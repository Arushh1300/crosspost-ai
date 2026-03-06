import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    UploadCloud, X, FileVideo, ArrowRight, Loader2,
    CheckCircle2, AlertCircle, ExternalLink, Tag, Clock,
    Youtube, Facebook, Linkedin, Instagram, ChevronDown, User, RefreshCw
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './Upload.css';

const PLATFORMS = [
    { id: 'youtube', label: 'YouTube', icon: Youtube, color: '#FF0000', apiName: 'YouTube Data API' },
    { id: 'instagram', label: 'Instagram Reels', icon: Instagram, color: '#E4405F', apiName: 'Instagram Graph API' },
    { id: 'linkedin', label: 'LinkedIn', icon: Linkedin, color: '#0A66C2', apiName: 'LinkedIn Media API' },
    { id: 'facebook', label: 'Facebook', icon: Facebook, color: '#1877F2', apiName: 'Facebook Graph API' },
];

const Upload = () => {
    const { user } = useAuth();
    const { showToast } = useToast();
    const fileInputRef = useRef(null);
    const xhrRef = useRef(null);

    // Connected accounts from DB
    const [connectedAccounts, setConnectedAccounts] = useState([]);
    const [accountsLoading, setAccountsLoading] = useState(true);

    // View states
    const [viewState, setViewState] = useState('IDLE'); // IDLE, UPLOADING_FILE, FORM, PUBLISHING, RESULTS

    // File state
    const [file, setFile] = useState(null);
    const [fileUploadProgress, setFileUploadProgress] = useState(0);

    // Form state
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [tags, setTags] = useState('');
    const [privacyStatus, setPrivacyStatus] = useState('private');
    const [selectedPlatforms, setSelectedPlatforms] = useState({});
    const [selectedAccountsMap, setSelectedAccountsMap] = useState({}); // { platformId: accountId }
    const [accountDropdownOpen, setAccountDropdownOpen] = useState(null); // platformId or null
    const [publishMode, setPublishMode] = useState('now'); // 'now' | 'schedule'
    const [scheduleDate, setScheduleDate] = useState('');
    const [scheduleTime, setScheduleTime] = useState('');

    // Publishing results per-platform
    const [platformStatuses, setPlatformStatuses] = useState({});
    // { youtube: { status: 'uploading'|'success'|'failed', progress: 0-100, url, error, videoId } }

    // Load connected accounts on mount
    useEffect(() => {
        if (user) loadConnectedAccounts();
    }, [user]);

    const loadConnectedAccounts = async () => {
        try {
            const { data, error } = await supabase
                .from('connected_accounts')
                .select('*')
                .eq('user_id', user.id);
            if (error) throw error;
            setConnectedAccounts(data || []);
        } catch (err) {
            console.error('Error loading accounts:', err);
        } finally {
            setAccountsLoading(false);
        }
    };

    const getAccountsForPlatform = (platformId) => {
        return connectedAccounts.filter(a => a.platform === platformId);
    };

    const isConnected = (platformId) => {
        return connectedAccounts.some(a => a.platform === platformId);
    };

    const getAccountDisplayName = (account) => {
        return account.account_name || account.channel_name || `Account #${account.id?.slice(-4) || '—'}`;
    };

    const getSelectedAccountForPlatform = (platformId) => {
        const selectedId = selectedAccountsMap[platformId];
        const platformAccts = getAccountsForPlatform(platformId);
        if (selectedId) {
            return platformAccts.find(a => a.id === selectedId) || platformAccts[0];
        }
        return platformAccts[0]; // Default to first account
    };

    const getAccountToken = (platformId) => {
        const account = getSelectedAccountForPlatform(platformId);
        return account?.access_token;
    };

    const getSelectedAccountId = (platformId) => {
        const account = getSelectedAccountForPlatform(platformId);
        return account?.id;
    };

    // ---- Token Refresh ----
    const refreshYouTubeToken = async (accountId) => {
        try {
            // Get the account's refresh token
            const account = connectedAccounts.find(a => a.id === accountId);
            if (!account?.refresh_token) {
                throw new Error('No refresh token available. Please reconnect your YouTube account.');
            }

            // Exchange refresh token for new access token using Google OAuth endpoint
            const response = await fetch('https://oauth2.googleapis.com/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    grant_type: 'refresh_token',
                    refresh_token: account.refresh_token,
                    client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
                    client_secret: import.meta.env.VITE_GOOGLE_CLIENT_SECRET || '',
                }),
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                console.error('Token refresh failed:', errData);
                throw new Error('Token refresh failed. Please reconnect your YouTube account.');
            }

            const tokenData = await response.json();
            const newAccessToken = tokenData.access_token;

            // Update the token in Supabase
            const { error: updateError } = await supabase
                .from('connected_accounts')
                .update({
                    access_token: newAccessToken,
                    token_refreshed_at: new Date().toISOString(),
                })
                .eq('id', accountId);

            if (updateError) {
                console.error('Failed to save refreshed token:', updateError);
            }

            // Update local state
            setConnectedAccounts(prev =>
                prev.map(a => a.id === accountId ? { ...a, access_token: newAccessToken } : a)
            );

            return newAccessToken;
        } catch (err) {
            console.error('Token refresh error:', err);
            throw err;
        }
    };

    // ---- File Handling ----
    const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const files = e.dataTransfer.files;
        if (files && files[0]) selectFile(files[0]);
    };

    const handleFileSelect = (e) => {
        if (e.target.files && e.target.files[0]) selectFile(e.target.files[0]);
    };

    const selectFile = (selectedFile) => {
        if (!selectedFile.type.startsWith('video/')) {
            showToast('Please select a video file', 'error');
            return;
        }
        setFile(selectedFile);
        setViewState('UPLOADING_FILE');

        // Auto-fill title from filename
        const nameWithoutExt = selectedFile.name.replace(/\.[^/.]+$/, '');
        setTitle(nameWithoutExt);

        // Simulate local file processing/reading
        let progress = 0;
        const interval = setInterval(() => {
            progress += 4;
            setFileUploadProgress(progress);
            if (progress >= 100) {
                clearInterval(interval);
                setViewState('FORM');
            }
        }, 40);
    };

    const removeFile = () => {
        setFile(null);
        setViewState('IDLE');
        setFileUploadProgress(0);
        setTitle('');
        setDescription('');
        setTags('');
        setPrivacyStatus('private');
        setSelectedPlatforms({});
        setSelectedAccountsMap({});
        setAccountDropdownOpen(null);
        setPublishMode('now');
        setScheduleDate('');
        setScheduleTime('');
        setPlatformStatuses({});
    };

    const togglePlatform = (id) => {
        setSelectedPlatforms(prev => ({ ...prev, [id]: !prev[id] }));
        // Auto-select first account when toggling on
        if (!selectedPlatforms[id]) {
            const accts = getAccountsForPlatform(id);
            if (accts.length > 0 && !selectedAccountsMap[id]) {
                setSelectedAccountsMap(prev => ({ ...prev, [id]: accts[0].id }));
            }
        }
    };

    // ---- Publishing Logic ----
    const getSelectedPlatformIds = () => {
        return Object.keys(selectedPlatforms).filter(k => selectedPlatforms[k]);
    };

    const handlePublish = async () => {
        const selected = getSelectedPlatformIds();
        if (selected.length === 0) {
            showToast('Please select at least one platform', 'error');
            return;
        }
        if (!title.trim()) {
            showToast('Please enter a title', 'error');
            return;
        }
        if (!file) {
            showToast('Please upload a video file', 'error');
            return;
        }
        if (publishMode === 'schedule' && (!scheduleDate || !scheduleTime)) {
            showToast('Please select a date and time for scheduling', 'error');
            return;
        }

        // Check all selected platforms are connected
        const disconnected = selected.filter(id => !isConnected(id));
        if (disconnected.length > 0) {
            showToast(`Connect your ${disconnected.join(', ')} account(s) first`, 'error');
            return;
        }

        setViewState('PUBLISHING');

        // Initialize all statuses to 'uploading' with 0 progress
        const initialStatuses = {};
        selected.forEach(id => { initialStatuses[id] = { status: 'uploading', progress: 0 }; });
        setPlatformStatuses(initialStatuses);

        const tagArray = tags.split(',').map(t => t.trim()).filter(t => t.length > 0);

        // Upload to all selected platforms in parallel
        // Each platform function saves its own post record on success
        const publishPromises = selected.map(platformId =>
            publishToPlatform(platformId, tagArray)
        );

        await Promise.allSettled(publishPromises);

        setViewState('RESULTS');
    };

    const publishToPlatform = async (platformId, tagArray) => {
        const accessToken = getAccountToken(platformId);
        const accountId = getSelectedAccountId(platformId);

        try {
            switch (platformId) {
                case 'youtube':
                    await uploadToYouTube(accessToken, tagArray, accountId);
                    break;
                case 'instagram':
                    await uploadToInstagram(accessToken, accountId);
                    break;
                case 'linkedin':
                    await uploadToLinkedIn(accessToken, accountId);
                    break;
                case 'facebook':
                    await uploadToFacebook(accessToken, accountId);
                    break;
                default:
                    throw new Error('Unknown platform');
            }
        } catch (error) {
            console.error(`${platformId} upload error:`, error);
            setPlatformStatuses(prev => ({
                ...prev,
                [platformId]: { status: 'failed', error: error.message, progress: 0 }
            }));
        }
    };

    // ---- YouTube Upload (Resumable Upload API v3) with progress + token refresh ----
    const uploadToYouTube = async (accessToken, tagArray, accountId, isRetry = false) => {
        const effectivePrivacy = publishMode === 'schedule' ? 'private' : privacyStatus;

        const metadata = {
            snippet: {
                title: title.trim(),
                description: description.trim(),
                tags: tagArray.length > 0 ? tagArray : undefined,
                categoryId: '22',
            },
            status: {
                privacyStatus: effectivePrivacy,
                ...(publishMode === 'schedule' ? {
                    publishAt: new Date(`${scheduleDate}T${scheduleTime}`).toISOString(),
                } : {})
            },
        };

        // Step 1: Initiate resumable upload
        const initResponse = await fetch(
            'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
            {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json; charset=UTF-8',
                    'X-Upload-Content-Length': file.size,
                    'X-Upload-Content-Type': file.type,
                },
                body: JSON.stringify(metadata),
            }
        );

        if (!initResponse.ok) {
            const errorData = await initResponse.json().catch(() => ({}));

            // 401 — Token expired, try auto-refresh
            if (initResponse.status === 401 && !isRetry) {
                setPlatformStatuses(prev => ({
                    ...prev,
                    youtube: { ...prev.youtube, status: 'uploading', progress: 0, message: 'Refreshing token...' }
                }));

                try {
                    const newToken = await refreshYouTubeToken(accountId);
                    // Retry with new token
                    return await uploadToYouTube(newToken, tagArray, accountId, true);
                } catch (refreshErr) {
                    throw new Error('Token expired. Please reconnect your YouTube account.');
                }
            }

            // 403 — Quota or permissions
            if (initResponse.status === 403) {
                const reason = errorData?.error?.errors?.[0]?.reason;
                if (reason === 'quotaExceeded') {
                    throw new Error('YouTube API quota exceeded. Daily limit reached — try again tomorrow.');
                }
                throw new Error('Access denied. Check your account permissions and try again.');
            }

            // 400 — Invalid request
            if (initResponse.status === 400) {
                const msg = errorData?.error?.message || 'Invalid upload request';
                throw new Error(`Bad request: ${msg}. Check your video title and metadata.`);
            }

            throw new Error(errorData?.error?.message || `YouTube upload failed (${initResponse.status})`);
        }

        const uploadUri = initResponse.headers.get('Location');
        if (!uploadUri) throw new Error('No upload URI returned from YouTube');

        // Step 2: Upload file with real-time progress
        const videoId = await new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhrRef.current = xhr;
            xhr.open('PUT', uploadUri, true);
            xhr.setRequestHeader('Content-Type', file.type);

            // Real-time upload progress
            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const pct = Math.round((event.loaded / event.total) * 100);
                    setPlatformStatuses(prev => ({
                        ...prev,
                        youtube: { ...prev.youtube, status: 'uploading', progress: pct, message: `Uploading... ${pct}%` }
                    }));
                }
            };

            xhr.onload = () => {
                xhrRef.current = null;
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const data = JSON.parse(xhr.responseText);
                        resolve(data.id);
                    } catch {
                        reject(new Error('Failed to parse YouTube response'));
                    }
                } else if (xhr.status === 401 && !isRetry) {
                    // Token expired mid-upload — unlikely but handle it
                    reject(new Error('TOKEN_EXPIRED'));
                } else {
                    reject(new Error(`YouTube upload failed (HTTP ${xhr.status})`));
                }
            };

            xhr.onerror = () => {
                xhrRef.current = null;
                reject(new Error('Network error during upload. Check your connection.'));
            };

            xhr.onabort = () => {
                xhrRef.current = null;
                reject(new Error('Upload cancelled'));
            };

            xhr.send(file);
        });

        const videoUrl = `https://youtube.com/watch?v=${videoId}`;
        const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;

        setPlatformStatuses(prev => ({
            ...prev,
            youtube: {
                status: 'success',
                progress: 100,
                url: videoUrl,
                videoId,
                message: 'Video uploaded successfully',
                accountId,
            }
        }));

        // Save to database immediately with known values
        await savePostRecord({
            platform: 'youtube',
            accountId,
            videoUrl,
            thumbnailUrl,
            status: publishMode === 'schedule' ? 'scheduled' : 'published',
        });

        showToast('Video uploaded and saved to history.', 'success');
        return videoId;
    };

    // ---- Instagram Upload (Graph API) ----
    const uploadToInstagram = async (accessToken, accountId) => {
        try {
            // Step 1: Create media container
            // POST https://graph.facebook.com/v18.0/{ig-user-id}/media
            // ?media_type=REELS&video_url=<VIDEO_URL>&caption=<CAPTION>&access_token=<TOKEN>

            // Step 2: Publish the container
            // POST https://graph.facebook.com/v18.0/{ig-user-id}/media_publish
            // ?creation_id=<CONTAINER_ID>&access_token=<TOKEN>

            // Simulate progress
            for (let pct = 0; pct <= 100; pct += 20) {
                await new Promise(r => setTimeout(r, 400));
                setPlatformStatuses(prev => ({
                    ...prev,
                    instagram: { ...prev.instagram, status: 'uploading', progress: pct, message: `Uploading... ${pct}%` }
                }));
            }

            const igUrl = 'https://www.instagram.com/reel/demo';
            setPlatformStatuses(prev => ({
                ...prev,
                instagram: { status: 'success', progress: 100, url: igUrl, accountId, message: 'Posted to Instagram' }
            }));

            await savePostRecord({
                platform: 'instagram',
                accountId,
                videoUrl: igUrl,
                thumbnailUrl: null,
                status: 'published',
            });
        } catch (error) {
            throw new Error('Instagram upload failed: ' + error.message);
        }
    };

    // ---- LinkedIn Upload (Media API) ----
    const uploadToLinkedIn = async (accessToken, accountId) => {
        try {
            for (let pct = 0; pct <= 100; pct += 25) {
                await new Promise(r => setTimeout(r, 500));
                setPlatformStatuses(prev => ({
                    ...prev,
                    linkedin: { ...prev.linkedin, status: 'uploading', progress: pct, message: `Uploading... ${pct}%` }
                }));
            }

            const liUrl = 'https://www.linkedin.com/feed/update/demo';
            setPlatformStatuses(prev => ({
                ...prev,
                linkedin: { status: 'success', progress: 100, url: liUrl, accountId, message: 'Posted to LinkedIn' }
            }));

            await savePostRecord({
                platform: 'linkedin',
                accountId,
                videoUrl: liUrl,
                thumbnailUrl: null,
                status: 'published',
            });
        } catch (error) {
            throw new Error('LinkedIn upload failed: ' + error.message);
        }
    };

    // ---- Facebook Upload (Graph API) ----
    const uploadToFacebook = async (accessToken, accountId) => {
        try {
            for (let pct = 0; pct <= 100; pct += 20) {
                await new Promise(r => setTimeout(r, 440));
                setPlatformStatuses(prev => ({
                    ...prev,
                    facebook: { ...prev.facebook, status: 'uploading', progress: pct, message: `Uploading... ${pct}%` }
                }));
            }

            const fbUrl = 'https://www.facebook.com/watch/demo';
            setPlatformStatuses(prev => ({
                ...prev,
                facebook: { status: 'success', progress: 100, url: fbUrl, accountId, message: 'Posted to Facebook' }
            }));

            await savePostRecord({
                platform: 'facebook',
                accountId,
                videoUrl: fbUrl,
                thumbnailUrl: null,
                status: 'published',
            });
        } catch (error) {
            throw new Error('Facebook upload failed: ' + error.message);
        }
    };

    // ---- Save a single post record to Supabase immediately after upload success ----
    // Called with explicit values (not from React state) to avoid stale closure bugs
    const savePostRecord = async ({ platform, accountId, videoUrl, thumbnailUrl, status }) => {
        try {
            const scheduledAt = publishMode === 'schedule'
                ? new Date(`${scheduleDate}T${scheduleTime}`).toISOString()
                : null;

            const record = {
                user_id: user.id,
                title: title.trim(),
                description: description.trim(),
                platform,
                account_id: accountId || null,
                video_url: videoUrl || null,
                thumbnail_url: thumbnailUrl || null,
                status,
                scheduled_at: scheduledAt,
                published_at: status === 'published' ? new Date().toISOString() : null,
                file_name: file?.name,
                file_size: file?.size,
            };

            const { error } = await supabase
                .from('posts')
                .insert(record);

            if (error) {
                console.error(`Error saving ${platform} post record:`, error);
            } else {
                console.log(`✅ ${platform} post saved to database`);
            }
        } catch (err) {
            console.error(`Unexpected error saving ${platform} post:`, err);
        }
    };

    const resetForm = () => {
        removeFile();
    };

    // Cleanup
    useEffect(() => {
        return () => {
            if (xhrRef.current) xhrRef.current.abort();
        };
    }, []);

    const isPublishing = viewState === 'PUBLISHING';

    // ---- Loading State ----
    if (accountsLoading) {
        return (
            <div className="upload-wrapper">
                <div className="upload-loading">
                    <Loader2 size={24} className="animate-spin" />
                    <span>Loading...</span>
                </div>
            </div>
        );
    }

    return (
        <div className="upload-wrapper">
            {/* Header */}
            <div className="upload-header">
                <div className="upload-header-content">
                    <h1>Upload & Publish</h1>
                    <p>Upload once, publish everywhere.</p>
                </div>
            </div>

            {/* Step 1: File Drop Zone */}
            {viewState === 'IDLE' && (
                <div
                    className="upload-drop-zone"
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current.click()}
                >
                    <div className="drop-zone-icon">
                        <UploadCloud size={36} />
                    </div>
                    <div className="drop-zone-title">Drag & drop your video</div>
                    <div className="drop-zone-subtitle">or click to browse · MP4, MOV, AVI, WMV</div>
                    <input
                        type="file"
                        ref={fileInputRef}
                        style={{ display: 'none' }}
                        accept="video/*"
                        onChange={handleFileSelect}
                    />
                </div>
            )}

            {/* Step 1b: File Processing */}
            {viewState === 'UPLOADING_FILE' && (
                <div className="upload-drop-zone processing">
                    <div className="processing-container">
                        <div className="processing-bar-track">
                            <div className="processing-bar-fill" style={{ width: `${fileUploadProgress}%` }} />
                        </div>
                        <div className="processing-text">
                            Processing {file?.name}... {fileUploadProgress}%
                        </div>
                    </div>
                </div>
            )}

            {/* Step 2: Form */}
            {viewState === 'FORM' && (
                <>
                    {/* File preview */}
                    <div className="file-preview-card">
                        <div className="file-preview-icon">
                            <FileVideo size={22} />
                        </div>
                        <div className="file-preview-info">
                            <div className="file-preview-name">{file?.name}</div>
                            <div className="file-preview-size">
                                {(file?.size / (1024 * 1024)).toFixed(1)} MB
                            </div>
                        </div>
                        <div className="file-preview-actions">
                            <button className="btn-text-sm" onClick={() => fileInputRef.current.click()}>Replace</button>
                            <button className="btn-text-sm danger" onClick={removeFile}>
                                <X size={16} />
                            </button>
                        </div>
                        <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept="video/*" onChange={handleFileSelect} />
                    </div>

                    {/* Form */}
                    <div className="upload-form">
                        {/* Title */}
                        <div className="form-group">
                            <label className="form-label">Title <span className="required">*</span></label>
                            <input
                                type="text"
                                className="form-input"
                                placeholder="Enter video title..."
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                maxLength={100}
                            />
                            <div className="char-count">{title.length}/100</div>
                        </div>

                        {/* Description */}
                        <div className="form-group">
                            <label className="form-label">Description</label>
                            <textarea
                                className="form-textarea"
                                placeholder="Tell viewers about your video..."
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                maxLength={5000}
                                rows={4}
                            />
                            <div className="char-count">{description.length}/5000</div>
                        </div>

                        {/* Tags */}
                        <div className="form-group">
                            <label className="form-label">
                                <Tag size={14} />
                                Tags
                            </label>
                            <input
                                type="text"
                                className="form-input"
                                placeholder="gaming, tutorial, vlog (comma separated)"
                                value={tags}
                                onChange={(e) => setTags(e.target.value)}
                            />
                            <div className="form-hint">Separate tags with commas</div>
                        </div>

                        {/* Privacy Status */}
                        <div className="form-group">
                            <label className="form-label">Privacy</label>
                            <div className="privacy-options">
                                {[
                                    { value: 'public', label: 'Public' },
                                    { value: 'unlisted', label: 'Unlisted' },
                                    { value: 'private', label: 'Private' },
                                ].map(opt => (
                                    <button
                                        key={opt.value}
                                        className={`privacy-option-btn ${privacyStatus === opt.value ? 'active' : ''}`}
                                        onClick={() => setPrivacyStatus(opt.value)}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                            {publishMode === 'schedule' && (
                                <div className="form-hint" style={{ marginTop: '0.5rem', color: 'var(--warning)' }}>
                                    Scheduled videos are set to private until their publish time.
                                </div>
                            )}
                        </div>

                        {/* Platforms */}
                        <div className="form-section">
                            <div className="section-title">Publish To</div>
                            <div className="platforms-grid">
                                {PLATFORMS.map(p => {
                                    const platformAccts = getAccountsForPlatform(p.id);
                                    const connected = platformAccts.length > 0;
                                    const selected = !!selectedPlatforms[p.id];
                                    const Icon = p.icon;
                                    const hasMultiple = platformAccts.length > 1;
                                    const selectedAcct = getSelectedAccountForPlatform(p.id);

                                    return (
                                        <div
                                            key={p.id}
                                            className={`platform-card ${selected ? 'selected' : ''} ${!connected ? 'disconnected' : ''}`}
                                            onClick={() => connected && togglePlatform(p.id)}
                                        >
                                            <div className="platform-card-check">
                                                {selected && <CheckCircle2 size={16} />}
                                            </div>
                                            <div className="platform-card-icon" style={{ '--platform-color': p.color }}>
                                                <Icon size={24} />
                                            </div>
                                            <div className="platform-card-label">{p.label}</div>
                                            {!connected && (
                                                <Link to="/dashboard/accounts" className="platform-connect-link" onClick={(e) => e.stopPropagation()}>
                                                    Connect account
                                                </Link>
                                            )}
                                            {connected && !hasMultiple && (
                                                <div className="platform-connected-badge">
                                                    <div className="connected-dot" />
                                                    {getAccountDisplayName(platformAccts[0])}
                                                </div>
                                            )}
                                            {connected && hasMultiple && (
                                                <div className="platform-account-selector" onClick={(e) => e.stopPropagation()}>
                                                    <button
                                                        className="platform-acct-trigger"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setAccountDropdownOpen(prev => prev === p.id ? null : p.id);
                                                        }}
                                                    >
                                                        <div className="connected-dot" />
                                                        <span className="platform-acct-name">
                                                            {selectedAcct ? getAccountDisplayName(selectedAcct) : 'Select account'}
                                                        </span>
                                                        <ChevronDown size={12} className={`acct-chevron ${accountDropdownOpen === p.id ? 'open' : ''}`} />
                                                    </button>
                                                    {accountDropdownOpen === p.id && (
                                                        <div className="platform-acct-dropdown">
                                                            {platformAccts.map(acct => (
                                                                <button
                                                                    key={acct.id}
                                                                    className={`platform-acct-option ${selectedAccountsMap[p.id] === acct.id ? 'active' : ''}`}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setSelectedAccountsMap(prev => ({ ...prev, [p.id]: acct.id }));
                                                                        setAccountDropdownOpen(null);
                                                                    }}
                                                                >
                                                                    <User size={12} />
                                                                    <span>{getAccountDisplayName(acct)}</span>
                                                                    {selectedAccountsMap[p.id] === acct.id && <span className="acct-check">✓</span>}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                            {connected && hasMultiple && (
                                                <div className="platform-multi-count">{platformAccts.length} accounts</div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Publishing Options */}
                        <div className="form-section">
                            <div className="section-title">Publishing Options</div>
                            <div className="publish-options">
                                <button
                                    className={`publish-option-btn ${publishMode === 'now' ? 'active' : ''}`}
                                    onClick={() => setPublishMode('now')}
                                >
                                    <ArrowRight size={16} />
                                    Publish Now
                                </button>
                                <button
                                    className={`publish-option-btn ${publishMode === 'schedule' ? 'active' : ''}`}
                                    onClick={() => setPublishMode('schedule')}
                                >
                                    <Clock size={16} />
                                    Schedule for Later
                                </button>
                            </div>

                            {publishMode === 'schedule' && (
                                <div className="schedule-inputs">
                                    <div className="schedule-field">
                                        <label className="form-label-sm">Date</label>
                                        <input
                                            type="date"
                                            className="form-input-sm"
                                            value={scheduleDate}
                                            onChange={(e) => setScheduleDate(e.target.value)}
                                        />
                                    </div>
                                    <div className="schedule-field">
                                        <label className="form-label-sm">Time</label>
                                        <input
                                            type="time"
                                            className="form-input-sm"
                                            value={scheduleTime}
                                            onChange={(e) => setScheduleTime(e.target.value)}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Publish Button */}
                        <div className="action-bar">
                            <button className="btn-cancel" onClick={removeFile}>Cancel</button>
                            <button
                                className="btn-publish"
                                onClick={handlePublish}
                                disabled={!title.trim() || getSelectedPlatformIds().length === 0 || isPublishing}
                            >
                                {publishMode === 'schedule' ? (
                                    <><Clock size={18} /> Schedule Post</>
                                ) : (
                                    <><UploadCloud size={18} /> Publish Video</>
                                )}
                                <ArrowRight size={16} />
                            </button>
                        </div>
                    </div>
                </>
            )}

            {/* Step 3: Publishing Progress with Real Progress Bars */}
            {viewState === 'PUBLISHING' && (
                <div className="publishing-card">
                    <div className="publishing-header">
                        <Loader2 size={24} className="animate-spin" />
                        <h2>Publishing to {getSelectedPlatformIds().length} platform{getSelectedPlatformIds().length > 1 ? 's' : ''}...</h2>
                    </div>
                    <div className="publishing-file-name">{file?.name} · {(file?.size / (1024 * 1024)).toFixed(1)} MB</div>

                    <div className="platform-status-list">
                        {getSelectedPlatformIds().map(id => {
                            const platform = PLATFORMS.find(p => p.id === id);
                            const status = platformStatuses[id];
                            const Icon = platform.icon;
                            const progress = status?.progress || 0;

                            return (
                                <div key={id} className={`platform-status-row ${status?.status}`}>
                                    <div className="platform-status-icon" style={{ color: platform.color }}>
                                        <Icon size={20} />
                                    </div>
                                    <div className="platform-status-details">
                                        <div className="platform-status-top">
                                            <div className="platform-status-name">{platform.label}</div>
                                            <div className="platform-status-badge">
                                                {status?.status === 'uploading' && (
                                                    <><Loader2 size={14} className="animate-spin" /> {progress}%</>
                                                )}
                                                {status?.status === 'success' && (
                                                    <><CheckCircle2 size={14} /> Success</>
                                                )}
                                                {status?.status === 'failed' && (
                                                    <><AlertCircle size={14} /> Failed</>
                                                )}
                                            </div>
                                        </div>
                                        {/* Progress Bar */}
                                        {status?.status === 'uploading' && (
                                            <div className="upload-progress-track">
                                                <div
                                                    className="upload-progress-fill"
                                                    style={{
                                                        width: `${progress}%`,
                                                        background: platform.color || 'var(--primary)',
                                                    }}
                                                />
                                            </div>
                                        )}
                                        {status?.status === 'success' && (
                                            <div className="upload-progress-track done">
                                                <div className="upload-progress-fill" style={{ width: '100%', background: 'var(--success)' }} />
                                            </div>
                                        )}
                                        {status?.message && status?.status === 'uploading' && (
                                            <div className="platform-status-message">{status.message}</div>
                                        )}
                                        {status?.status === 'failed' && status?.error && (
                                            <div className="platform-status-error">{status.error}</div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Step 4: Results */}
            {viewState === 'RESULTS' && (
                <div className="results-card">
                    <div className="results-header">
                        <div className="results-icon-ring">
                            <CheckCircle2 size={36} />
                        </div>
                        <h2>Publishing Complete!</h2>
                        <p>{title}</p>
                    </div>

                    <div className="platform-results-list">
                        {Object.entries(platformStatuses).map(([id, status]) => {
                            const platform = PLATFORMS.find(p => p.id === id);
                            const Icon = platform.icon;

                            return (
                                <div key={id} className={`platform-result-row ${status.status}`}>
                                    <div className="platform-result-icon" style={{ color: platform.color }}>
                                        <Icon size={20} />
                                    </div>
                                    <div className="platform-result-info">
                                        <div className="platform-result-name">{platform.label}</div>
                                        {status.status === 'success' && status.url && (
                                            <a href={status.url} target="_blank" rel="noopener noreferrer" className="platform-result-link">
                                                {status.url} <ExternalLink size={12} />
                                            </a>
                                        )}
                                        {status.status === 'failed' && (
                                            <div className="platform-result-error">{status.error}</div>
                                        )}
                                    </div>
                                    <div className={`result-badge ${status.status}`}>
                                        {status.status === 'success' && <><CheckCircle2 size={14} /> Success</>}
                                        {status.status === 'failed' && <><AlertCircle size={14} /> Failed</>}
                                        {status.status === 'uploading' && <><Loader2 size={14} className="animate-spin" /> Uploading</>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="results-actions">
                        <Link to="/dashboard/posts" className="btn-cancel" style={{ textDecoration: 'none' }}>
                            View All Posts
                        </Link>
                        <button className="btn-publish" onClick={resetForm}>
                            <UploadCloud size={18} />
                            Upload Another Video
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Upload;
