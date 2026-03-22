import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    User, Upload, Globe, Zap, Bot, Settings2, Shield,
    CheckCircle, Loader2, AlertTriangle, Camera, X, Eye, EyeOff, Lock
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth }  from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './Settings.css';

// ── Timezone list ────────────────────────────────────────────────────────────
const TIMEZONES = [
    { value: 'Pacific/Honolulu',    label: 'Hawaii (HST, UTC-10)' },
    { value: 'America/Anchorage',   label: 'Alaska (AKST, UTC-9)' },
    { value: 'America/Los_Angeles', label: 'Pacific Time (PST, UTC-8)' },
    { value: 'America/Denver',      label: 'Mountain Time (MST, UTC-7)' },
    { value: 'America/Chicago',     label: 'Central Time (CST, UTC-6)' },
    { value: 'America/New_York',    label: 'Eastern Time (EST, UTC-5)' },
    { value: 'America/Sao_Paulo',   label: 'Brazil (BRT, UTC-3)' },
    { value: 'Europe/London',       label: 'London (GMT, UTC+0)' },
    { value: 'Europe/Paris',        label: 'Central Europe (CET, UTC+1)' },
    { value: 'Europe/Moscow',       label: 'Moscow (MSK, UTC+3)' },
    { value: 'Asia/Dubai',          label: 'Dubai (GST, UTC+4)' },
    { value: 'Asia/Kolkata',        label: 'India (IST, UTC+5:30)' },
    { value: 'Asia/Bangkok',        label: 'Bangkok (ICT, UTC+7)' },
    { value: 'Asia/Shanghai',       label: 'China (CST, UTC+8)' },
    { value: 'Asia/Tokyo',          label: 'Tokyo (JST, UTC+9)' },
    { value: 'Australia/Sydney',    label: 'Sydney (AEDT, UTC+11)' },
];

// ── Toggle switch ────────────────────────────────────────────────────────────
const Toggle = ({ id, checked, onChange }) => (
    <label className="stgs-switch" htmlFor={id}>
        <input id={id} type="checkbox" checked={checked} onChange={onChange} />
        <span className="stgs-switch-track" />
    </label>
);

// ── Section card wrapper ─────────────────────────────────────────────────────
const SectionCard = ({ icon, iconClass, title, subtitle, children }) => (
    <div className="stgs-card">
        <div className="stgs-card-header">
            <div className={`stgs-card-icon ${iconClass}`}>{icon}</div>
            <div>
                <div className="stgs-card-title">{title}</div>
                {subtitle && <div className="stgs-card-subtitle">{subtitle}</div>}
            </div>
        </div>
        {children}
    </div>
);

// ── Default state ────────────────────────────────────────────────────────────
const defaultProfile = { full_name: '', avatar_url: '' };
const defaultSettings = {
    default_visibility:     'public',
    default_title_template: '',
    default_description:    '',
    default_tags:           '',
    ai_auto_title:          false,
    ai_auto_description:    false,
    ai_tone:                'professional',
    auto_post_after_upload: false,
    retry_failed_uploads:   false,
    timezone:               'Asia/Kolkata',
};

// ────────────────────────────────────────────────────────────────────────────
const Settings = () => {
    const { user, logout }  = useAuth();
    const { showToast }     = useToast();
    const navigate          = useNavigate();
    const avatarInputRef    = useRef(null);

    // ── State ────────────────────────────────────────────────────────────────
    const [pageLoading,  setPageLoading]  = useState(true);
    const [saving,       setSaving]       = useState(false);
    const [saved,        setSaved]        = useState(false);

    const [profile,      setProfile]      = useState(defaultProfile);
    const [settings,     setSettings]     = useState(defaultSettings);

    // Avatar
    const [avatarFile,   setAvatarFile]   = useState(null);    // File object pending upload
    const [avatarPreview,setAvatarPreview]= useState(null);    // object url for preview
    const [uploadingAvatar, setUploadingAvatar] = useState(false);

    // Delete modal
    const [showDeleteModal,  setShowDeleteModal]  = useState(false);
    const [deleteConfirmText, setDeleteConfirmText] = useState('');
    const [deleting,          setDeleting]          = useState(false);

    // ── Load on mount ────────────────────────────────────────────────────────
    useEffect(() => {
        if (user) loadAll();
    }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

    // Revoke object URL on unmount
    useEffect(() => {
        return () => { if (avatarPreview) URL.revokeObjectURL(avatarPreview); };
    }, [avatarPreview]);

    const loadAll = async () => {
        setPageLoading(true);
        try {
            const [profileRes, settingsRes] = await Promise.all([
                supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
                supabase.from('user_settings').select('*').eq('user_id', user.id).maybeSingle(),
            ]);

            if (profileRes.error)  throw profileRes.error;
            if (settingsRes.error) throw settingsRes.error;

            if (profileRes.data) {
                setProfile({
                    full_name:  profileRes.data.full_name  ?? '',
                    avatar_url: profileRes.data.avatar_url ?? '',
                });
            }
            if (settingsRes.data) {
                setSettings(prev => ({ ...prev, ...settingsRes.data }));
            }
        } catch (err) {
            console.error('[Settings] Load error:', err);
            showToast('Failed to load settings. Please refresh.', 'error');
        } finally {
            setPageLoading(false);
        }
    };

    // ── Field helpers ────────────────────────────────────────────────────────
    const setProfileField  = (k, v) => setProfile(p  => ({ ...p, [k]: v }));
    const setSettingsField = (k, v) => setSettings(s => ({ ...s, [k]: v }));

    // ── Avatar pick/preview ──────────────────────────────────────────────────
    const handleAvatarPick = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            showToast('Avatar must be under 2 MB', 'error'); return;
        }
        if (!file.type.startsWith('image/')) {
            showToast('Please select an image file', 'error'); return;
        }
        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
        setAvatarFile(file);
        setAvatarPreview(URL.createObjectURL(file));
    };

    const handleRemoveAvatar = () => {
        setAvatarFile(null);
        if (avatarPreview) { URL.revokeObjectURL(avatarPreview); setAvatarPreview(null); }
        setProfileField('avatar_url', '');
        if (avatarInputRef.current) avatarInputRef.current.value = '';
    };

    // ── Upload avatar to Supabase Storage ────────────────────────────────────
    const uploadAvatar = async () => {
        if (!avatarFile || !user) return profile.avatar_url;
        setUploadingAvatar(true);
        try {
            const ext      = avatarFile.name.split('.').pop();
            const filePath = `${user.id}/avatar_${Date.now()}.${ext}`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(filePath, avatarFile, { upsert: true, contentType: avatarFile.type });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(filePath);

            return publicUrl;
        } finally {
            setUploadingAvatar(false);
        }
    };

    // ── Save all ─────────────────────────────────────────────────────────────
    const handleSave = async () => {
        if (!user) return;
        setSaving(true);
        setSaved(false);
        try {
            // 1. Upload avatar if a new file was picked
            let avatarUrl = profile.avatar_url;
            if (avatarFile) {
                avatarUrl = await uploadAvatar();
            }

            // 2. Upsert profile
            const { error: profileErr } = await supabase
                .from('profiles')
                .upsert({
                    id:         user.id,
                    full_name:  profile.full_name,
                    avatar_url: avatarUrl,
                    updated_at: new Date().toISOString(),
                }, { onConflict: 'id' });

            if (profileErr) throw profileErr;

            // 3. Upsert settings
            const { error: settingsErr } = await supabase
                .from('user_settings')
                .upsert({
                    user_id:                user.id,
                    default_visibility:     settings.default_visibility,
                    default_title_template: settings.default_title_template,
                    default_description:    settings.default_description,
                    default_tags:           settings.default_tags,
                    ai_auto_title:          settings.ai_auto_title,
                    ai_auto_description:    settings.ai_auto_description,
                    ai_tone:                settings.ai_tone,
                    auto_post_after_upload: settings.auto_post_after_upload,
                    retry_failed_uploads:   settings.retry_failed_uploads,
                    timezone:               settings.timezone,
                    updated_at:             new Date().toISOString(),
                }, { onConflict: 'user_id' });

            if (settingsErr) throw settingsErr;

            // Persist the uploaded URL into local state
            setProfileField('avatar_url', avatarUrl);
            setAvatarFile(null);

            showToast('Settings saved successfully!', 'success');
            setSaved(true);
            setTimeout(() => setSaved(false), 3000);
        } catch (err) {
            console.error('[Settings] Save error:', err);
            showToast(err.message ?? 'Failed to save settings', 'error');
        } finally {
            setSaving(false);
        }
    };

    // ── Delete account ───────────────────────────────────────────────────────
    const handleDeleteAccount = async () => {
        if (deleteConfirmText !== 'DELETE') return;
        setDeleting(true);
        try {
            // Edge function or Supabase admin call would be needed for
            // production account deletion. Here we sign out and clear data.
            await supabase.from('user_settings').delete().eq('user_id', user.id);
            await supabase.from('profiles').delete().eq('id', user.id);
            await logout();
            showToast('Your account data has been deleted.', 'success');
            navigate('/login');
        } catch (err) {
            console.error('[Settings] Delete error:', err);
            showToast(err.message ?? 'Failed to delete account', 'error');
        } finally {
            setDeleting(false);
            setShowDeleteModal(false);
            setDeleteConfirmText('');
        }
    };

    // ── Avatar source ────────────────────────────────────────────────────────
    const avatarSrc    = avatarPreview || profile.avatar_url || null;
    const initials     = (profile.full_name || user?.email || '?')
        .split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

    // ── Loading skeleton ─────────────────────────────────────────────────────
    if (pageLoading) {
        return (
            <div className="settings-wrapper">
                <div className="settings-page-header">
                    <h1>Settings</h1>
                </div>
                {[1, 2, 3].map(i => (
                    <div key={i} className="stgs-card" style={{ marginBottom: '1.25rem' }}>
                        <div className="stgs-skeleton" style={{ height: '20px', width: '160px', marginBottom: '1.25rem' }} />
                        <div className="stgs-skeleton" style={{ height: '48px', marginBottom: '0.75rem' }} />
                        <div className="stgs-skeleton" style={{ height: '48px' }} />
                    </div>
                ))}
            </div>
        );
    }

    // ── Render ───────────────────────────────────────────────────────────────
    return (
        <>
            <div className="settings-wrapper">

                {/* Page header */}
                <div className="settings-page-header">
                    <h1>Settings</h1>
                    <p>Manage your profile, upload defaults, AI behaviour, and account preferences.</p>
                </div>

                {/* ── 1. Profile ─────────────────────────────────────────── */}
                <SectionCard
                    icon={<User size={16} />}
                    iconClass="purple"
                    title="Profile"
                    subtitle="Your public identity on CrossPost AI"
                >
                    {/* Avatar */}
                    <div className="stgs-avatar-row">
                        <div className="stgs-avatar-wrap" onClick={() => avatarInputRef.current?.click()} title="Change avatar">
                            {avatarSrc
                                ? <img src={avatarSrc} alt="Avatar" className="stgs-avatar" />
                                : <div className="stgs-avatar-initials">{initials}</div>
                            }
                            <div className="stgs-avatar-upload-overlay">
                                {uploadingAvatar
                                    ? <Loader2 size={18} color="#fff" style={{ animation: 'spin 0.8s linear infinite' }} />
                                    : <Camera size={18} color="#fff" />
                                }
                            </div>
                            <input
                                ref={avatarInputRef}
                                type="file"
                                accept="image/*"
                                style={{ display: 'none' }}
                                onChange={handleAvatarPick}
                            />
                        </div>
                        <div className="stgs-avatar-actions">
                            <button className="stgs-btn stgs-btn-ghost" type="button"
                                onClick={() => avatarInputRef.current?.click()}>
                                <Upload size={13} /> Upload photo
                            </button>
                            {(avatarSrc) && (
                                <button className="stgs-btn stgs-btn-danger-ghost" type="button"
                                    onClick={handleRemoveAvatar}>
                                    <X size={13} /> Remove
                                </button>
                            )}
                            <p>JPG, PNG or WebP — max 2 MB</p>
                        </div>
                    </div>

                    {/* Fields */}
                    <div className="stgs-form-grid">
                        <div className="stgs-field">
                            <label className="stgs-label">Full Name</label>
                            <input
                                id="settings-full-name"
                                type="text"
                                className="stgs-input"
                                placeholder="Your display name"
                                value={profile.full_name}
                                onChange={e => setProfileField('full_name', e.target.value)}
                            />
                        </div>
                        <div className="stgs-field">
                            <label className="stgs-label">
                                <Lock size={11} /> Email Address
                            </label>
                            <input
                                id="settings-email"
                                type="email"
                                className="stgs-input"
                                value={user?.email ?? ''}
                                readOnly
                                title="Email is managed by your authentication provider"
                            />
                            <span className="stgs-input-hint">Managed by your auth provider — cannot be changed here.</span>
                        </div>
                    </div>
                </SectionCard>

                {/* ── 2. Upload Defaults ─────────────────────────────────── */}
                <SectionCard
                    icon={<Upload size={16} />}
                    iconClass="sky"
                    title="Upload Defaults"
                    subtitle="Pre-fill these values every time you start a new upload"
                >
                    {/* Visibility */}
                    <div className="stgs-field" style={{ marginBottom: '1rem' }}>
                        <label className="stgs-label"><Eye size={11} /> Default Visibility</label>
                        <div className="stgs-radio-group">
                            {['public', 'unlisted', 'private'].map(v => (
                                <div
                                    key={v}
                                    id={`vis-${v}`}
                                    className={`stgs-radio-option ${settings.default_visibility === v ? 'selected' : ''}`}
                                    onClick={() => setSettingsField('default_visibility', v)}
                                >
                                    {v === 'public'   && <Globe  size={14} />}
                                    {v === 'unlisted' && <EyeOff size={14} />}
                                    {v === 'private'  && <Lock   size={14} />}
                                    {v.charAt(0).toUpperCase() + v.slice(1)}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="stgs-form-grid">
                        <div className="stgs-field full">
                            <label className="stgs-label">Default Title Template</label>
                            <input
                                id="settings-title-template"
                                type="text"
                                className="stgs-input"
                                placeholder="e.g. My Video — {date}"
                                value={settings.default_title_template}
                                onChange={e => setSettingsField('default_title_template', e.target.value)}
                            />
                            <span className="stgs-input-hint">Use {'{date}'} as a dynamic placeholder.</span>
                        </div>

                        <div className="stgs-field full">
                            <label className="stgs-label">Default Description</label>
                            <textarea
                                id="settings-default-desc"
                                className="stgs-textarea"
                                placeholder="Add a description that auto-fills on every upload…"
                                value={settings.default_description}
                                onChange={e => setSettingsField('default_description', e.target.value)}
                                rows={3}
                            />
                        </div>

                        <div className="stgs-field full">
                            <label className="stgs-label">Default Tags</label>
                            <input
                                id="settings-default-tags"
                                type="text"
                                className="stgs-input"
                                placeholder="shorts, tutorial, vlog (comma-separated)"
                                value={settings.default_tags}
                                onChange={e => setSettingsField('default_tags', e.target.value)}
                            />
                            <span className="stgs-input-hint">Separate tags with commas. Applied to every upload unless overridden.</span>
                        </div>
                    </div>
                </SectionCard>

                {/* ── 3. AI Settings ─────────────────────────────────────── */}
                <SectionCard
                    icon={<Bot size={16} />}
                    iconClass="green"
                    title="AI Settings"
                    subtitle="Control how CrossPost AI generates content for you"
                >
                    <div className="stgs-toggle-row">
                        <div className="stgs-toggle-info">
                            <div className="stgs-toggle-label">Auto-generate title</div>
                            <div className="stgs-toggle-desc">AI suggests a title from your video content when you upload.</div>
                        </div>
                        <Toggle id="ai-auto-title"
                            checked={settings.ai_auto_title}
                            onChange={e => setSettingsField('ai_auto_title', e.target.checked)} />
                    </div>

                    <div className="stgs-toggle-row">
                        <div className="stgs-toggle-info">
                            <div className="stgs-toggle-label">Auto-generate description</div>
                            <div className="stgs-toggle-desc">AI writes a description based on your title and tags.</div>
                        </div>
                        <Toggle id="ai-auto-desc"
                            checked={settings.ai_auto_description}
                            onChange={e => setSettingsField('ai_auto_description', e.target.checked)} />
                    </div>

                    <div className="stgs-toggle-row">
                        <div className="stgs-toggle-info">
                            <div className="stgs-toggle-label">Writing tone</div>
                            <div className="stgs-toggle-desc">Affects how AI phrases generated titles and descriptions.</div>
                        </div>
                        <select
                            id="settings-ai-tone"
                            className="stgs-select"
                            style={{ width: 'auto', minWidth: '140px' }}
                            value={settings.ai_tone}
                            onChange={e => setSettingsField('ai_tone', e.target.value)}
                        >
                            <option value="viral">🚀 Viral</option>
                            <option value="professional">💼 Professional</option>
                            <option value="casual">😊 Casual</option>
                        </select>
                    </div>
                </SectionCard>

                {/* ── 4. Automation ──────────────────────────────────────── */}
                <SectionCard
                    icon={<Zap size={16} />}
                    iconClass="amber"
                    title="Automation"
                    subtitle="Set what happens automatically after you upload"
                >
                    <div className="stgs-toggle-row">
                        <div className="stgs-toggle-info">
                            <div className="stgs-toggle-label">Auto-post after upload</div>
                            <div className="stgs-toggle-desc">Publish immediately once the upload completes — skip the review step.</div>
                        </div>
                        <Toggle id="auto-post"
                            checked={settings.auto_post_after_upload}
                            onChange={e => setSettingsField('auto_post_after_upload', e.target.checked)} />
                    </div>

                    <div className="stgs-toggle-row">
                        <div className="stgs-toggle-info">
                            <div className="stgs-toggle-label">Retry failed uploads</div>
                            <div className="stgs-toggle-desc">Automatically retry up to 3 times if an upload fails due to a network error.</div>
                        </div>
                        <Toggle id="retry-failed"
                            checked={settings.retry_failed_uploads}
                            onChange={e => setSettingsField('retry_failed_uploads', e.target.checked)} />
                    </div>
                </SectionCard>

                {/* ── 5. Preferences ─────────────────────────────────────── */}
                <SectionCard
                    icon={<Settings2 size={16} />}
                    iconClass="slate"
                    title="Preferences"
                    subtitle="Regional and display settings"
                >
                    <div className="stgs-field">
                        <label className="stgs-label"><Globe size={11} /> Timezone</label>
                        <select
                            id="settings-timezone"
                            className="stgs-select"
                            value={settings.timezone}
                            onChange={e => setSettingsField('timezone', e.target.value)}
                        >
                            {TIMEZONES.map(tz => (
                                <option key={tz.value} value={tz.value}>{tz.label}</option>
                            ))}
                        </select>
                        <span className="stgs-input-hint">Used for scheduling and analytics timestamps.</span>
                    </div>
                </SectionCard>

                {/* ── 6. Security ────────────────────────────────────────── */}
                <SectionCard
                    icon={<Shield size={16} />}
                    iconClass="red"
                    title="Security & Account"
                    subtitle="Manage your session and account data"
                >
                    <div className="stgs-toggle-row" style={{ borderBottom: 'none' }}>
                        <div className="stgs-toggle-info">
                            <div className="stgs-toggle-label">Sign out</div>
                            <div className="stgs-toggle-desc">End your current session on this device.</div>
                        </div>
                        <button
                            id="settings-logout-btn"
                            className="stgs-btn stgs-btn-ghost"
                            type="button"
                            onClick={logout}
                        >
                            Sign out
                        </button>
                    </div>

                    <div style={{ marginTop: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-color)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div>
                                <div className="stgs-toggle-label" style={{ color: 'var(--error)' }}>Delete account</div>
                                <div className="stgs-toggle-desc">Permanently remove all your data. This cannot be undone.</div>
                            </div>
                            <button
                                id="settings-delete-account-btn"
                                className="stgs-btn stgs-btn-danger-ghost"
                                type="button"
                                onClick={() => setShowDeleteModal(true)}
                            >
                                <AlertTriangle size={13} /> Delete account
                            </button>
                        </div>
                    </div>
                </SectionCard>

            </div>

            {/* ── Sticky save bar ──────────────────────────────────────── */}
            <div className="stgs-save-bar">
                {saved && (
                    <span className="stgs-save-status">
                        <CheckCircle size={14} /> Saved
                    </span>
                )}
                <button
                    id="settings-save-btn"
                    className="stgs-btn-save"
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                >
                    {saving
                        ? <><Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} /> Saving…</>
                        : <><CheckCircle size={15} /> Save Changes</>
                    }
                </button>
            </div>

            {/* ── Spin keyframe (inline, no extra CSS file needed) ─────── */}
            <style>{`
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to   { transform: rotate(360deg); }
                }
            `}</style>

            {/* ── Delete Confirmation Modal ─────────────────────────────── */}
            {showDeleteModal && (
                <div
                    className="stgs-modal-backdrop"
                    onClick={e => { if (e.target === e.currentTarget) setShowDeleteModal(false); }}
                >
                    <div className="stgs-modal">
                        <div className="stgs-modal-icon">
                            <AlertTriangle size={24} />
                        </div>
                        <h3>Delete your account?</h3>
                        <p>
                            This will permanently delete your profile, settings, and all connected account data.
                            Your uploaded videos on platforms like YouTube will <strong>not</strong> be deleted.
                            <br /><br />
                            Type <strong>DELETE</strong> to confirm.
                        </p>
                        <input
                            id="settings-delete-confirm-input"
                            type="text"
                            className="stgs-modal-confirm-input"
                            placeholder="Type DELETE to confirm"
                            value={deleteConfirmText}
                            onChange={e => setDeleteConfirmText(e.target.value)}
                            autoFocus
                        />
                        <div className="stgs-modal-actions">
                            <button
                                className="stgs-btn-modal-cancel"
                                type="button"
                                onClick={() => { setShowDeleteModal(false); setDeleteConfirmText(''); }}
                            >
                                Cancel
                            </button>
                            <button
                                id="settings-delete-confirm-btn"
                                className="stgs-btn-modal-delete"
                                type="button"
                                onClick={handleDeleteAccount}
                                disabled={deleteConfirmText !== 'DELETE' || deleting}
                            >
                                {deleting ? 'Deleting…' : 'Delete account'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default Settings;
