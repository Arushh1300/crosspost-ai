import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    UploadCloud, X, FileVideo, Youtube, ArrowRight, Loader2,
    CheckCircle2, AlertCircle, ExternalLink, Tag, Lock, Globe, EyeOff
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './YouTubeUpload.css';

const PRIVACY_OPTIONS = [
    { value: 'public', label: 'Public', icon: Globe, desc: 'Anyone can search for and view' },
    { value: 'unlisted', label: 'Unlisted', icon: EyeOff, desc: 'Anyone with the link can view' },
    { value: 'private', label: 'Private', icon: Lock, desc: 'Only you can view' },
];

const YouTubeUpload = () => {
    const { user } = useAuth();
    const { showToast } = useToast();
    const fileInputRef = useRef(null);

    // YouTube account state
    const [ytAccount, setYtAccount] = useState(null);
    const [accountLoading, setAccountLoading] = useState(true);

    // File state
    const [file, setFile] = useState(null);
    const [viewState, setViewState] = useState('IDLE'); // IDLE, FORM, UPLOADING, SUCCESS, ERROR

    // Form state
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [tags, setTags] = useState('');
    const [privacy, setPrivacy] = useState('private');

    // Upload state
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadedVideoId, setUploadedVideoId] = useState(null);
    const [uploadError, setUploadError] = useState(null);
    const xhrRef = useRef(null);

    // Load connected YouTube account
    useEffect(() => {
        const loadYtAccount = async () => {
            if (!user) return;
            try {
                const { data, error } = await supabase
                    .from('connected_accounts')
                    .select('*')
                    .eq('user_id', user.id)
                    .eq('platform', 'youtube')
                    .maybeSingle();

                if (error) throw error;
                setYtAccount(data);
            } catch (err) {
                console.error('Error loading YouTube account:', err);
            } finally {
                setAccountLoading(false);
            }
        };
        loadYtAccount();
    }, [user]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (xhrRef.current) {
                xhrRef.current.abort();
            }
        };
    }, []);

    // File selection handlers
    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const files = e.dataTransfer.files;
        if (files && files[0]) {
            selectFile(files[0]);
        }
    };

    const handleFileSelect = (e) => {
        if (e.target.files && e.target.files[0]) {
            selectFile(e.target.files[0]);
        }
    };

    const selectFile = (selectedFile) => {
        if (!selectedFile.type.startsWith('video/')) {
            showToast('Please select a video file', 'error');
            return;
        }
        setFile(selectedFile);
        setViewState('FORM');
        setUploadError(null);
        setUploadedVideoId(null);

        // Auto-fill title from filename (strip extension)
        const nameWithoutExtension = selectedFile.name.replace(/\.[^/.]+$/, '');
        setTitle(nameWithoutExtension);
    };

    const removeFile = () => {
        setFile(null);
        setViewState('IDLE');
        setTitle('');
        setDescription('');
        setTags('');
        setPrivacy('private');
        setUploadProgress(0);
        setUploadError(null);
        setUploadedVideoId(null);
    };

    // YouTube Resumable Upload
    const handleUpload = async () => {
        if (!file || !title.trim()) {
            showToast('Please provide a title for your video', 'error');
            return;
        }

        if (!ytAccount?.access_token) {
            showToast('YouTube account not connected', 'error');
            return;
        }

        setViewState('UPLOADING');
        setUploadProgress(0);
        setUploadError(null);

        const accessToken = ytAccount.access_token;

        // Parse tags string into array
        const tagArray = tags
            .split(',')
            .map(t => t.trim())
            .filter(t => t.length > 0);

        // Step 1: Initiate resumable upload session
        const metadata = {
            snippet: {
                title: title.trim(),
                description: description.trim(),
                tags: tagArray.length > 0 ? tagArray : undefined,
                categoryId: '22', // People & Blogs
            },
            status: {
                privacyStatus: privacy,
            },
        };

        try {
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
                console.error('YouTube upload init error:', initResponse.status, errorData);

                if (initResponse.status === 401) {
                    setUploadError('YouTube token expired. Please reconnect your account.');
                } else if (initResponse.status === 403) {
                    const reason = errorData?.error?.errors?.[0]?.reason;
                    if (reason === 'quotaExceeded') {
                        setUploadError('YouTube API daily quota exceeded. Try again tomorrow.');
                    } else {
                        setUploadError('Access denied. Check your YouTube permissions.');
                    }
                } else {
                    setUploadError(errorData?.error?.message || 'Failed to start upload');
                }
                setViewState('ERROR');
                return;
            }

            // Get the resumable upload URI from the Location header
            const uploadUri = initResponse.headers.get('Location');
            if (!uploadUri) {
                setUploadError('Failed to get upload URI from YouTube');
                setViewState('ERROR');
                return;
            }

            // Step 2: Upload the file with progress tracking via XHR
            await uploadFileWithProgress(uploadUri, accessToken);

        } catch (error) {
            console.error('YouTube upload error:', error);
            setUploadError('An unexpected error occurred during upload');
            setViewState('ERROR');
        }
    };

    const uploadFileWithProgress = (uploadUri, accessToken) => {
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhrRef.current = xhr;

            xhr.open('PUT', uploadUri, true);
            xhr.setRequestHeader('Content-Type', file.type);

            // Track upload progress
            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const percentComplete = Math.round((event.loaded / event.total) * 100);
                    setUploadProgress(percentComplete);
                }
            };

            xhr.onload = async () => {
                xhrRef.current = null;

                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const responseData = JSON.parse(xhr.responseText);
                        const videoId = responseData.id;
                        setUploadedVideoId(videoId);

                        // Save to database
                        await saveUploadedVideo(videoId, responseData);

                        setViewState('SUCCESS');
                        showToast('Video uploaded to YouTube successfully!', 'success');
                    } catch (parseError) {
                        console.error('Error parsing upload response:', parseError);
                        setUploadError('Upload completed but failed to process response');
                        setViewState('ERROR');
                    }
                } else {
                    let errorMsg = 'Upload failed';
                    try {
                        const errorData = JSON.parse(xhr.responseText);
                        errorMsg = errorData?.error?.message || errorMsg;
                        if (xhr.status === 401) {
                            errorMsg = 'YouTube token expired. Please reconnect your account.';
                        } else if (xhr.status === 403) {
                            errorMsg = 'YouTube API quota exceeded. Try again later.';
                        }
                    } catch (e) { /* ignore parse errors */ }
                    setUploadError(errorMsg);
                    setViewState('ERROR');
                }
                resolve();
            };

            xhr.onerror = () => {
                xhrRef.current = null;
                setUploadError('Network error during upload');
                setViewState('ERROR');
                resolve();
            };

            xhr.onabort = () => {
                xhrRef.current = null;
                setUploadError('Upload was cancelled');
                setViewState('ERROR');
                resolve();
            };

            xhr.send(file);
        });
    };

    const saveUploadedVideo = async (videoId, responseData) => {
        try {
            const { error } = await supabase
                .from('uploaded_videos')
                .insert({
                    user_id: user.id,
                    platform: 'youtube',
                    video_id: videoId,
                    title: title.trim(),
                    description: description.trim(),
                    privacy_status: privacy,
                    video_url: `https://www.youtube.com/watch?v=${videoId}`,
                    uploaded_at: new Date().toISOString(),
                });

            if (error) {
                console.error('Error saving video to database:', error);
                // Don't fail the whole upload for a DB save error
            }
        } catch (err) {
            console.error('Unexpected error saving video info:', err);
        }
    };

    const cancelUpload = () => {
        if (xhrRef.current) {
            xhrRef.current.abort();
        }
    };

    const resetForm = () => {
        setFile(null);
        setViewState('IDLE');
        setTitle('');
        setDescription('');
        setTags('');
        setPrivacy('private');
        setUploadProgress(0);
        setUploadError(null);
        setUploadedVideoId(null);
    };

    // Loading state
    if (accountLoading) {
        return (
            <div className="yt-upload-wrapper">
                <div className="yt-upload-loading">Loading...</div>
            </div>
        );
    }

    // Not connected state
    if (!ytAccount) {
        return (
            <div className="yt-upload-wrapper">
                <div className="yt-upload-header">
                    <div className="yt-upload-header-icon">
                        <Youtube size={24} color="#FF0000" />
                    </div>
                    <h1>Upload to YouTube</h1>
                    <p>Publish videos directly to your YouTube channel</p>
                </div>

                <div className="yt-upload-not-connected">
                    <div className="yt-nc-icon-ring">
                        <Youtube size={36} />
                    </div>
                    <h3>Connect your YouTube channel to upload videos.</h3>
                    <p>Link your Google account to start uploading videos directly from Crosspost AI.</p>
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
                <div className="yt-upload-header-icon">
                    <Youtube size={24} color="#FF0000" />
                </div>
                <h1>Upload to YouTube</h1>
                <p>Publish videos directly to your YouTube channel</p>
            </div>

            {/* IDLE: Drop zone */}
            {viewState === 'IDLE' && (
                <div
                    className="yt-drop-zone"
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current.click()}
                >
                    <div className="yt-drop-icon">
                        <UploadCloud size={32} />
                    </div>
                    <div className="yt-drop-title">Drag & drop your video</div>
                    <div className="yt-drop-subtitle">or click to browse · MP4, MOV, AVI, WMV</div>
                    <input
                        type="file"
                        ref={fileInputRef}
                        style={{ display: 'none' }}
                        accept="video/*"
                        onChange={handleFileSelect}
                    />
                </div>
            )}

            {/* FORM: File selected, fill in details */}
            {viewState === 'FORM' && (
                <>
                    {/* File preview card */}
                    <div className="yt-file-preview">
                        <div className="yt-file-thumb">
                            <FileVideo size={22} />
                        </div>
                        <div className="yt-file-info">
                            <div className="yt-file-name">{file?.name}</div>
                            <div className="yt-file-size">
                                {(file?.size / (1024 * 1024)).toFixed(1)} MB
                            </div>
                        </div>
                        <div className="yt-file-actions">
                            <button className="btn-text-yt" onClick={() => fileInputRef.current.click()}>
                                Replace
                            </button>
                            <button className="btn-text-yt danger" onClick={removeFile}>
                                <X size={16} />
                            </button>
                        </div>
                        <input
                            type="file"
                            ref={fileInputRef}
                            style={{ display: 'none' }}
                            accept="video/*"
                            onChange={handleFileSelect}
                        />
                    </div>

                    {/* Metadata form */}
                    <div className="yt-form">
                        {/* Title */}
                        <div className="yt-form-group">
                            <label className="yt-form-label">Title <span className="required">*</span></label>
                            <input
                                type="text"
                                className="yt-form-input"
                                placeholder="Enter video title..."
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                maxLength={100}
                            />
                            <div className="yt-char-count">{title.length}/100</div>
                        </div>

                        {/* Description */}
                        <div className="yt-form-group">
                            <label className="yt-form-label">Description</label>
                            <textarea
                                className="yt-form-textarea"
                                placeholder="Tell viewers about your video..."
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                maxLength={5000}
                                rows={4}
                            />
                            <div className="yt-char-count">{description.length}/5000</div>
                        </div>

                        {/* Tags */}
                        <div className="yt-form-group">
                            <label className="yt-form-label">
                                <Tag size={14} />
                                Tags
                            </label>
                            <input
                                type="text"
                                className="yt-form-input"
                                placeholder="gaming, tutorial, vlog (comma separated)"
                                value={tags}
                                onChange={(e) => setTags(e.target.value)}
                            />
                            <div className="yt-form-hint">Separate tags with commas</div>
                        </div>

                        {/* Privacy */}
                        <div className="yt-form-group">
                            <label className="yt-form-label">
                                <Lock size={14} />
                                Privacy
                            </label>
                            <div className="yt-privacy-grid">
                                {PRIVACY_OPTIONS.map(opt => {
                                    const Icon = opt.icon;
                                    return (
                                        <div
                                            key={opt.value}
                                            className={`yt-privacy-card ${privacy === opt.value ? 'selected' : ''}`}
                                            onClick={() => setPrivacy(opt.value)}
                                        >
                                            <div className="yt-privacy-icon">
                                                <Icon size={18} />
                                            </div>
                                            <div className="yt-privacy-label">{opt.label}</div>
                                            <div className="yt-privacy-desc">{opt.desc}</div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Upload button */}
                        <div className="yt-action-bar">
                            <button className="btn-cancel-yt" onClick={removeFile}>
                                Cancel
                            </button>
                            <button
                                className="btn-upload-yt"
                                onClick={handleUpload}
                                disabled={!title.trim()}
                            >
                                <Youtube size={18} />
                                Upload to YouTube
                                <ArrowRight size={16} />
                            </button>
                        </div>
                    </div>
                </>
            )}

            {/* UPLOADING: Progress */}
            {viewState === 'UPLOADING' && (
                <div className="yt-upload-progress-card">
                    <div className="yt-progress-header">
                        <Youtube size={24} color="#FF0000" />
                        <span>Uploading to YouTube...</span>
                    </div>
                    <div className="yt-progress-file-name">{file?.name}</div>
                    <div className="yt-progress-bar-track">
                        <div
                            className="yt-progress-bar-fill"
                            style={{ width: `${uploadProgress}%` }}
                        />
                    </div>
                    <div className="yt-progress-info">
                        <span>{uploadProgress}% complete</span>
                        <span>{(file?.size / (1024 * 1024)).toFixed(1)} MB</span>
                    </div>
                    <button className="btn-cancel-upload" onClick={cancelUpload}>
                        Cancel Upload
                    </button>
                </div>
            )}

            {/* SUCCESS */}
            {viewState === 'SUCCESS' && (
                <div className="yt-success-card">
                    <div className="yt-success-icon-ring">
                        <CheckCircle2 size={36} />
                    </div>
                    <h2>Video Uploaded Successfully!</h2>
                    <p className="yt-success-title">{title}</p>

                    {uploadedVideoId && (
                        <a
                            href={`https://www.youtube.com/watch?v=${uploadedVideoId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="yt-video-link"
                        >
                            <Youtube size={16} />
                            youtube.com/watch?v={uploadedVideoId}
                            <ExternalLink size={14} />
                        </a>
                    )}

                    <div className="yt-success-meta">
                        <span className={`yt-privacy-badge ${privacy}`}>
                            {privacy === 'public' && <Globe size={12} />}
                            {privacy === 'unlisted' && <EyeOff size={12} />}
                            {privacy === 'private' && <Lock size={12} />}
                            {privacy.charAt(0).toUpperCase() + privacy.slice(1)}
                        </span>
                    </div>

                    <button className="btn-upload-another" onClick={resetForm}>
                        Upload Another Video
                    </button>
                </div>
            )}

            {/* ERROR */}
            {viewState === 'ERROR' && (
                <div className="yt-error-card">
                    <div className="yt-error-icon-ring">
                        <AlertCircle size={36} />
                    </div>
                    <h2>Upload Failed</h2>
                    <p className="yt-error-message">{uploadError}</p>

                    <div className="yt-error-actions">
                        {uploadError?.includes('reconnect') && (
                            <Link to="/dashboard/accounts">
                                <button className="btn-connect-yt">
                                    Reconnect YouTube
                                </button>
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
