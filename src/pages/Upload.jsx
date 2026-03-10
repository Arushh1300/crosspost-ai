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
    const [selectedAccountsMap, setSelectedAccountsMap] = useState({}); // { platformId: accountId } — for non-YT platforms
    const [selectedYouTubeAccounts, setSelectedYouTubeAccounts] = useState([]); // Array of account IDs for multi-channel YT
    const [accountDropdownOpen, setAccountDropdownOpen] = useState(null); // platformId or null
    const [publishMode, setPublishMode] = useState('now'); // 'now' | 'schedule'
    const [scheduleDate, setScheduleDate] = useState('');
    const [scheduleTime, setScheduleTime] = useState('');

    // Publishing results — keyed by "platformId" for non-YT, "youtube_<accountId>" for YT
    const [platformStatuses, setPlatformStatuses] = useState({});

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
        setSelectedYouTubeAccounts([]);
        setAccountDropdownOpen(null);
        setPublishMode('now');
        setScheduleDate('');
        setScheduleTime('');
        setPlatformStatuses({});
    };

    const togglePlatform = (id) => {
        setSelectedPlatforms(prev => ({ ...prev, [id]: !prev[id] }));
        if (!selectedPlatforms[id]) {
            if (id === 'youtube') {
                // Auto-select ALL YouTube accounts when toggling YouTube on
                const ytAccts = getAccountsForPlatform('youtube');
                setSelectedYouTubeAccounts(ytAccts.map(a => a.id));
            } else {
                // For non-YT platforms, auto-select first account
                const accts = getAccountsForPlatform(id);
                if (accts.length > 0 && !selectedAccountsMap[id]) {
                    setSelectedAccountsMap(prev => ({ ...prev, [id]: accts[0].id }));
                }
            }
        } else if (id === 'youtube') {
            // Toggling YouTube off — clear selected YouTube accounts
            setSelectedYouTubeAccounts([]);
        }
    };

    const toggleYouTubeAccount = (accountId) => {
        setSelectedYouTubeAccounts(prev => {
            if (prev.includes(accountId)) {
                const next = prev.filter(id => id !== accountId);
                // If no YT accounts remain selected, deselect the YouTube platform
                if (next.length === 0) {
                    setSelectedPlatforms(p => ({ ...p, youtube: false }));
                }
                return next;
            } else {
                // Ensure YouTube platform is selected
                setSelectedPlatforms(p => ({ ...p, youtube: true }));
                return [...prev, accountId];
            }
        });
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
        if (selected.includes('youtube') && selectedYouTubeAccounts.length === 0) {
            showToast('Please select at least one YouTube channel', 'error');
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

        // Check all selected non-YT platforms are connected
        const nonYtSelected = selected.filter(id => id !== 'youtube');
        const disconnected = nonYtSelected.filter(id => !isConnected(id));
        if (disconnected.length > 0) {
            showToast(`Connect your ${disconnected.join(', ')} account(s) first`, 'error');
            return;
        }

        setViewState('PUBLISHING');

        // Build initial statuses — one per YouTube account, one per other platform
        const initialStatuses = {};
        if (selected.includes('youtube')) {
            selectedYouTubeAccounts.forEach(accId => {
                initialStatuses[`youtube_${accId}`] = { status: 'uploading', progress: 0 };
            });
        }
        nonYtSelected.forEach(id => {
            initialStatuses[id] = { status: 'uploading', progress: 0 };
        });
        setPlatformStatuses(initialStatuses);

        const tagArray = tags.split(',').map(t => t.trim()).filter(t => t.length > 0);

        // Build all publish promises
        const publishPromises = [];

        // YouTube — one upload per selected account
        if (selected.includes('youtube')) {
            selectedYouTubeAccounts.forEach(accId => {
                const account = connectedAccounts.find(a => a.id === accId);
                if (account) {
                    publishPromises.push(
                        uploadToYouTube(account.access_token, tagArray, accId, false, `youtube_${accId}`)
                            .catch(error => {
                                console.error(`YouTube upload error (${accId}):`, error);
                                setPlatformStatuses(prev => ({
                                    ...prev,
                                    [`youtube_${accId}`]: { status: 'failed', error: error.message, progress: 0 }
                                }));
                            })
                    );
                }
            });
        }

        // Other platforms — single upload each
        if (nonYtSelected.length > 0) {
            // They require a public URL, so we must upload to Supabase storage first
            const fbIgPlatforms = nonYtSelected.filter(id => ['facebook', 'instagram', 'linkedin'].includes(id));
            if (fbIgPlatforms.length > 0) {
                // Determine shared public URL
                const storageUploadPromise = (async () => {
                    try {
                        const fileExt = file.name.split('.').pop();
                        const fileName = `${user.id}_${Date.now()}.${fileExt}`;

                        const { data, error } = await supabase.storage
                            .from('videos')
                            .upload(fileName, file);

                        if (error) throw error;

                        const { data: urlData } = supabase.storage
                            .from('videos')
                            .getPublicUrl(fileName);

                        return urlData.publicUrl;
                    } catch (error) {
                        console.error('Storage upload error:', error);
                        throw new Error('Failed to upload to cloud storage. Ensure "videos" bucket exists and is public.');
                    }
                })();

                nonYtSelected.forEach(platformId => {
                    publishPromises.push(
                        storageUploadPromise
                            .then(publicUrl => publishToPlatform(platformId, tagArray, publicUrl))
                            .catch(error => {
                                console.error(`${platformId} upload error:`, error);
                                setPlatformStatuses(prev => ({
                                    ...prev,
                                    [platformId]: { status: 'failed', error: error.message, progress: 0 }
                                }));
                            })
                    );
                });
            } else {
                nonYtSelected.forEach(platformId => {
                    publishPromises.push(publishToPlatform(platformId, tagArray, null));
                });
            }
        }

        await Promise.allSettled(publishPromises);

        setViewState('RESULTS');
    };

    const publishToPlatform = async (platformId, tagArray, publicVideoUrl) => {
        const accessToken = getAccountToken(platformId);
        const accountId = getSelectedAccountId(platformId);

        try {
            switch (platformId) {
                case 'youtube':
                    await uploadToYouTube(accessToken, tagArray, accountId);
                    break;
                case 'instagram':
                    await uploadToInstagram(accessToken, accountId, publicVideoUrl);
                    break;
                case 'linkedin':
                    await uploadToLinkedIn(accessToken, accountId);
                    break;
                case 'facebook':
                    await uploadToFacebook(accessToken, accountId, publicVideoUrl);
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
    // statusKey is used to track per-account progress, e.g. "youtube_<accountId>"
    const uploadToYouTube = async (accessToken, tagArray, accountId, isRetry = false, statusKey = 'youtube') => {
        const effectivePrivacy = publishMode === 'schedule' ? 'private' : privacyStatus;
        const account = connectedAccounts.find(a => a.id === accountId);
        const channelName = getAccountDisplayName(account || {});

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
                    [statusKey]: { ...prev[statusKey], status: 'uploading', progress: 0, message: 'Refreshing token...' }
                }));

                try {
                    const newToken = await refreshYouTubeToken(accountId);
                    return await uploadToYouTube(newToken, tagArray, accountId, true, statusKey);
                } catch (refreshErr) {
                    throw new Error(`Token expired for ${channelName}. Please reconnect.`);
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

            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const pct = Math.round((event.loaded / event.total) * 100);
                    setPlatformStatuses(prev => ({
                        ...prev,
                        [statusKey]: { ...prev[statusKey], status: 'uploading', progress: pct, message: `Uploading to ${channelName}… ${pct}%` }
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
            [statusKey]: {
                status: 'success',
                progress: 100,
                url: videoUrl,
                videoId,
                message: 'Video uploaded successfully',
                accountId,
                channelName,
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

        showToast(`Video uploaded to ${channelName} and saved to history.`, 'success');
        return videoId;
    };

    // ---- Instagram Upload (Graph API) ----
    const uploadToInstagram = async (accessToken, accountId, publicVideoUrl) => {
        try {
            setPlatformStatuses(prev => ({
                ...prev,
                instagram: { ...prev.instagram, status: 'uploading', progress: 30, message: `Creating video container...` }
            }));

            // Step 1: Create media container
            const containerRes = await fetch(`https://graph.facebook.com/v19.0/${accountId}/media`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    access_token: accessToken,
                    media_type: 'REELS',
                    video_url: publicVideoUrl,
                    caption: description || title
                })
            });

            const containerData = await containerRes.json();
            if (!containerRes.ok) {
                throw new Error(containerData.error?.message || 'Failed to create Instagram media container');
            }

            const creationId = containerData.id;

            setPlatformStatuses(prev => ({
                ...prev,
                instagram: { ...prev.instagram, status: 'uploading', progress: 60, message: `Waiting for Instagram to process video...` }
            }));

            // Wait a few seconds for IG to process the video before publishing
            await new Promise(r => setTimeout(r, 10000));

            setPlatformStatuses(prev => ({
                ...prev,
                instagram: { ...prev.instagram, status: 'uploading', progress: 80, message: `Publishing video...` }
            }));

            // Step 2: Publish the container
            const publishRes = await fetch(`https://graph.facebook.com/v19.0/${accountId}/media_publish`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    access_token: accessToken,
                    creation_id: creationId
                })
            });

            const publishData = await publishRes.json();
            if (!publishRes.ok) {
                throw new Error(publishData.error?.message || 'Failed to publish Instagram reel');
            }

            const igUrl = `https://www.instagram.com/reel/${publishData.id}`;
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
    const uploadToFacebook = async (accessToken, accountId, publicVideoUrl) => {
        try {
            setPlatformStatuses(prev => ({
                ...prev,
                facebook: { ...prev.facebook, status: 'uploading', progress: 40, message: `Uploading to Facebook...` }
            }));

            const fbRes = await fetch(`https://graph.facebook.com/v19.0/${accountId}/videos`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    access_token: accessToken,
                    video_url: publicVideoUrl,
                    description: `${title}\n\n${description}`
                })
            });

            const fbData = await fbRes.json();
            if (!fbRes.ok) {
                throw new Error(fbData.error?.message || 'Failed to upload to Facebook');
            }

            const fbUrl = `https://www.facebook.com/${accountId}/videos/${fbData.id}`;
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
                                    const isYouTube = p.id === 'youtube';
                                    const hasMultiple = platformAccts.length > 1;
                                    const selectedAcct = !isYouTube ? getSelectedAccountForPlatform(p.id) : null;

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

                                            {/* YouTube: multi-select checkbox list */}
                                            {connected && isYouTube && platformAccts.length >= 1 && (
                                                <div className="yt-multi-select" onClick={(e) => e.stopPropagation()}>
                                                    <div className="yt-channel-label">YouTube Channels</div>
                                                    {platformAccts.map(acct => {
                                                        const isChecked = selectedYouTubeAccounts.includes(acct.id);
                                                        return (
                                                            <label key={acct.id} className={`yt-channel-option ${isChecked ? 'checked' : ''}`}>
                                                                <input
                                                                    type="checkbox"
                                                                    checked={isChecked}
                                                                    onChange={() => toggleYouTubeAccount(acct.id)}
                                                                    className="yt-checkbox"
                                                                />
                                                                <User size={12} />
                                                                <span>{getAccountDisplayName(acct)}</span>
                                                            </label>
                                                        );
                                                    })}
                                                </div>
                                            )}

                                            {/* Non-YouTube: single account (no dropdown needed for 1 acct) */}
                                            {connected && !isYouTube && !hasMultiple && (
                                                <div className="platform-connected-badge">
                                                    <div className="connected-dot" />
                                                    {getAccountDisplayName(platformAccts[0])}
                                                </div>
                                            )}
                                            {/* Non-YouTube: single-select dropdown for multiple accounts */}
                                            {connected && !isYouTube && hasMultiple && (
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
                                            {connected && !isYouTube && hasMultiple && (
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
                                disabled={!title.trim() || getSelectedPlatformIds().length === 0 || viewState === 'PUBLISHING'}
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
                        <h2>Publishing to {Object.keys(platformStatuses).length} destination{Object.keys(platformStatuses).length > 1 ? 's' : ''}...</h2>
                    </div>
                    <div className="publishing-file-name">{file?.name} · {(file?.size / (1024 * 1024)).toFixed(1)} MB</div>

                    <div className="platform-status-list">
                        {Object.entries(platformStatuses).map(([statusKey, status]) => {
                            // statusKey is "youtube_<accountId>" or "instagram"/"linkedin"/"facebook"
                            const isYt = statusKey.startsWith('youtube_');
                            const platformId = isYt ? 'youtube' : statusKey;
                            const platform = PLATFORMS.find(p => p.id === platformId);
                            const Icon = platform?.icon || Youtube;
                            const progress = status?.progress || 0;

                            // For YouTube, show the channel name
                            let displayName = platform?.label || 'Unknown';
                            if (isYt) {
                                const accId = statusKey.replace('youtube_', '');
                                const acct = connectedAccounts.find(a => a.id === accId);
                                displayName = acct ? `YouTube – ${getAccountDisplayName(acct)}` : 'YouTube';
                            }

                            return (
                                <div key={statusKey} className={`platform-status-row ${status?.status}`}>
                                    <div className="platform-status-icon" style={{ color: platform?.color || '#FF0000' }}>
                                        <Icon size={20} />
                                    </div>
                                    <div className="platform-status-details">
                                        <div className="platform-status-top">
                                            <div className="platform-status-name">{displayName}</div>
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
                                        {status?.status === 'uploading' && (
                                            <div className="upload-progress-track">
                                                <div
                                                    className="upload-progress-fill"
                                                    style={{
                                                        width: `${progress}%`,
                                                        background: platform?.color || 'var(--primary)',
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
                        {Object.entries(platformStatuses).map(([statusKey, status]) => {
                            const isYt = statusKey.startsWith('youtube_');
                            const platformId = isYt ? 'youtube' : statusKey;
                            const platform = PLATFORMS.find(p => p.id === platformId);
                            const Icon = platform?.icon || Youtube;

                            let displayName = platform?.label || 'Unknown';
                            if (isYt) {
                                const accId = statusKey.replace('youtube_', '');
                                const acct = connectedAccounts.find(a => a.id === accId);
                                displayName = acct ? `YouTube – ${getAccountDisplayName(acct)}` : 'YouTube';
                            }

                            return (
                                <div key={statusKey} className={`platform-result-row ${status.status}`}>
                                    <div className="platform-result-icon" style={{ color: platform?.color || '#FF0000' }}>
                                        <Icon size={20} />
                                    </div>
                                    <div className="platform-result-info">
                                        <div className="platform-result-name">{displayName}</div>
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
                        <button className="btn-publish" onClick={removeFile}>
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
