import React, { useState, useRef, useEffect } from 'react';
import {
    UploadCloud, X, Wand2, Calendar, FileVideo,
    Youtube, Facebook, Linkedin, Instagram, ArrowRight, Loader2
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import './Upload.css';

const SUPPORTED_PLATFORMS = [
    { id: 'youtube', label: 'YouTube', icon: Youtube },
    { id: 'instagram', label: 'Instagram', icon: Instagram },
    { id: 'tiktok', label: 'TikTok', icon: FileVideo }, // Using generic for TikTok as lucide might not have it or it's named differently
    { id: 'facebook', label: 'Facebook', icon: Facebook },
    { id: 'linkedin', label: 'LinkedIn', icon: Linkedin },
];

const Upload = () => {
    const { showToast } = useToast();
    const fileInputRef = useRef(null);

    // States
    const [viewState, setViewState] = useState('IDLE'); // IDLE, UPLOADING, PREVIEW
    const [file, setFile] = useState(null);
    const [uploadProgress, setUploadProgress] = useState(0);

    // Form Data
    const [caption, setCaption] = useState('');
    const [platforms, setPlatforms] = useState({});
    const [scheduleMode, setScheduleMode] = useState('now'); // 'now', 'schedule'
    const [scheduleTime, setScheduleTime] = useState('');
    const [isPublishing, setIsPublishing] = useState(false);
    const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);

    // Drag & Drop Handlers
    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const files = e.dataTransfer.files;
        if (files && files[0]) {
            startUpload(files[0]);
        }
    };

    const handleFileSelect = (e) => {
        if (e.target.files && e.target.files[0]) {
            startUpload(e.target.files[0]);
        }
    };

    const startUpload = (selectedFile) => {
        setViewState('UPLOADING');
        setFile(selectedFile);

        // Simulate upload progress
        let progress = 0;
        const interval = setInterval(() => {
            progress += 5;
            setUploadProgress(progress);
            if (progress >= 100) {
                clearInterval(interval);
                setViewState('PREVIEW');
            }
        }, 80); // ~1.6s upload time
    };

    const removeFile = () => {
        setFile(null);
        setViewState('IDLE');
        setUploadProgress(0);
        // Reset form potentially? 
        // For better UX, maybe keep caption/platforms if user just wants to swap file
    };

    const generateCaption = () => {
        setIsGeneratingCaption(true);
        setTimeout(() => {
            setCaption("🚀 Unlocking the power of AI automation! Here's how I saved 10 hours this week using this simple workflow. #AI #Productivity #TechTips");
            setIsGeneratingCaption(false);
            showToast('Caption generated!', 'success');
        }, 1500);
    };

    const togglePlatform = (id) => {
        setPlatforms(prev => ({
            ...prev,
            [id]: !prev[id]
        }));
    };

    const handlePublish = () => {
        setIsPublishing(true);
        setTimeout(() => {
            setIsPublishing(false);
            showToast('Video published successfully!', 'success');
            // Full Reset
            setFile(null);
            setViewState('IDLE');
            setCaption('');
            setPlatforms({});
            setScheduleTime('');
            setScheduleMode('now');
        }, 2000);
    };

    return (
        <div className="upload-page-wrapper">
            <div className="page-header">
                <h1>New Post</h1>
                <p>Upload straight to your audience.</p>
            </div>

            {/* 1. Upload Zone (Hero) */}
            {viewState === 'IDLE' && (
                <div
                    className="upload-zone"
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current.click()}
                >
                    <div className="upload-icon-wrapper">
                        <UploadCloud size={32} />
                    </div>
                    <div className="upload-title">Drag & drop video</div>
                    <div className="upload-subtitle">or click to browse</div>
                    <input
                        type="file"
                        ref={fileInputRef}
                        style={{ display: 'none' }}
                        accept="video/*"
                        onChange={handleFileSelect}
                    />
                </div>
            )}

            {/* 2. Uploading State */}
            {viewState === 'UPLOADING' && (
                <div className="upload-zone" style={{ cursor: 'default' }}>
                    <div className="loading-container">
                        <div className="progress-bar-track">
                            <div
                                className="progress-bar-fill"
                                style={{ width: `${uploadProgress}%` }}
                            />
                        </div>
                        <div className="loading-text">Uploading {file?.name}... {uploadProgress}%</div>
                    </div>
                </div>
            )}

            {/* 3. Preview & Form State */}
            {viewState === 'PREVIEW' && (
                <>
                    <div className="preview-card">
                        <div className="preview-thumbnail-box">
                            <FileVideo size={24} />
                        </div>
                        <div className="file-meta">
                            <div className="file-name">{file?.name}</div>
                            <div className="file-size">{(file?.size / (1024 * 1024)).toFixed(2)} MB</div>
                        </div>
                        <div className="preview-actions">
                            <button className="btn-text" onClick={() => fileInputRef.current.click()}>Replace</button>
                            <button className="btn-text danger" onClick={removeFile}>Remove</button>
                        </div>
                    </div>

                    <div className="upload-form">

                        {/* Caption Section */}
                        <div className="form-section">
                            <div className="form-section-title">Caption</div>
                            <div className="caption-area-wrapper">
                                <textarea
                                    className="caption-input"
                                    placeholder="Write a caption..."
                                    value={caption}
                                    onChange={(e) => setCaption(e.target.value)}
                                />
                                <button
                                    className="ai-pill"
                                    onClick={generateCaption}
                                    disabled={isGeneratingCaption}
                                >
                                    <Wand2 size={12} />
                                    {isGeneratingCaption ? 'Generating...' : 'AI Generate'}
                                </button>
                            </div>
                        </div>

                        {/* Platforms Section */}
                        <div className="form-section">
                            <div className="form-section-title">Publish To</div>
                            <div className="platforms-row">
                                {SUPPORTED_PLATFORMS.map(p => (
                                    <div
                                        key={p.id}
                                        className={`platform-card-new ${platforms[p.id] ? 'selected' : ''}`}
                                        onClick={() => togglePlatform(p.id)}
                                    >
                                        <div className="p-icon">
                                            <p.icon size={24} strokeWidth={1.5} />
                                        </div>
                                        <div className="p-name">{p.label}</div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Scheduling Section */}
                        <div className="form-section">
                            <div className="form-section-title">Timing</div>
                            <div className="schedule-control">
                                <button
                                    className={`sched-btn ${scheduleMode === 'now' ? 'active' : ''}`}
                                    onClick={() => setScheduleMode('now')}
                                >
                                    Publish Now
                                </button>
                                <button
                                    className={`sched-btn ${scheduleMode === 'schedule' ? 'active' : ''}`}
                                    onClick={() => setScheduleMode('schedule')}
                                >
                                    Schedule
                                </button>
                            </div>

                            {scheduleMode === 'schedule' && (
                                <div className="date-picker-wrapper">
                                    <input
                                        type="datetime-local"
                                        className="custom-date-input"
                                        value={scheduleTime}
                                        onChange={(e) => setScheduleTime(e.target.value)}
                                    />
                                </div>
                            )}
                        </div>

                        {/* Primary Action */}
                        <div className="action-area">
                            <button
                                className="btn-publish-hero"
                                onClick={handlePublish}
                                disabled={isPublishing}
                            >
                                {isPublishing ? (
                                    <>
                                        <Loader2 size={18} className="animate-spin" />
                                        Publishing...
                                    </>
                                ) : (
                                    <>
                                        {scheduleMode === 'schedule' ? 'Schedule Post' : 'Publish Video'}
                                        <ArrowRight size={18} />
                                    </>
                                )}
                            </button>
                        </div>

                    </div>
                </>
            )}
        </div>
    );
};

export default Upload;
