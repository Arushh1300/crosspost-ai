/**
 * platforms.js — Single source of truth for all platform configuration.
 *
 * status: 'active'       → platform is live; show Connect button
 * status: 'coming_soon'  → platform is not yet available; show disabled "Coming Soon" badge
 *
 * To activate a platform, simply change its status from 'coming_soon' to 'active'.
 * Both the ConnectedAccounts page and the Dashboard onboarding card read from this file.
 */

import { Youtube, Instagram, Facebook, Linkedin, Twitter } from 'lucide-react';

export const PLATFORMS = [
    {
        id: 'youtube',
        name: 'YouTube',
        icon: Youtube,
        color: '#FF0000',
        supportsMultiple: true,
        description: 'Upload videos to your YouTube channels',
        status: 'active',
    },
    {
        id: 'instagram',
        name: 'Instagram',
        icon: Instagram,
        color: '#E4405F',
        supportsMultiple: true,
        description: 'Post Reels to your Instagram accounts',
        status: 'coming_soon',
    },
    {
        id: 'facebook',
        name: 'Facebook',
        icon: Facebook,
        color: '#1877F2',
        supportsMultiple: false,
        description: 'Post to Facebook pages',
        status: 'coming_soon',
    },
    {
        id: 'linkedin',
        name: 'LinkedIn',
        icon: Linkedin,
        color: '#0A66C2',
        supportsMultiple: false,
        description: 'Share videos on LinkedIn',
        status: 'coming_soon',
    },
    {
        id: 'twitter',
        name: 'Twitter / X',
        icon: Twitter,
        color: '#1DA1F2',
        supportsMultiple: false,
        description: 'Post videos and clips to Twitter / X',
        status: 'coming_soon',
    },
];

/** Helper — find a platform config by its id string */
export const getPlatformConfig = (id) =>
    PLATFORMS.find((p) => p.id === id) ?? null;

/** Helper — returns true if this platform is live */
export const isPlatformActive = (id) =>
    getPlatformConfig(id)?.status === 'active';
