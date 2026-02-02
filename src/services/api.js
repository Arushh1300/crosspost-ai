import { API_BASE_URL, OAUTH_CONFIG } from '../config';

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export const api = {
    // Videos
    getVideos: async () => {
        await delay(500);
        const storedVideos = localStorage.getItem('videos');
        if (storedVideos) {
            return JSON.parse(storedVideos);
        }

        // Seed initial data for demo
        const initialVideos = [
            {
                id: '1',
                caption: 'Excited to launch our new feature! 🚀 #LaunchDay #Tech',
                thumbnail: 'https://images.unsplash.com/photo-1593720213428-28a5b9e94613?w=300&q=80',
                platforms: ['youtube', 'linkedin', 'facebook'],
                status: 'POSTED',
                postedAt: new Date(Date.now() - 86400000).toISOString(),
                createdAt: new Date(Date.now() - 90000000).toISOString(),
            },
            {
                id: '2',
                caption: 'Behind the scenes at the office 🎥 #WorkLife #Culture',
                thumbnail: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=300&q=80',
                platforms: ['instagram', 'tiktok'],
                status: 'MANUAL_REQUIRED',
                scheduledFor: null,
                createdAt: new Date(Date.now() - 3600000).toISOString(),
            },
            {
                id: '3',
                caption: '5 Tips for better productivity 📈',
                thumbnail: 'https://images.unsplash.com/photo-1664575602276-acd073f104c1?w=300&q=80',
                platforms: ['youtube', 'linkedin'],
                status: 'SCHEDULED',
                scheduledFor: new Date(Date.now() + 172800000).toISOString(),
                createdAt: new Date(Date.now() - 10000000).toISOString(),
            },
            {
                id: '4',
                caption: 'Q&A Session with the CEO 🎤',
                thumbnail: 'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=300&q=80',
                platforms: ['facebook'],
                status: 'DRAFT',
                createdAt: new Date(Date.now() - 200000).toISOString(),
            }
        ];

        localStorage.setItem('videos', JSON.stringify(initialVideos));
        return initialVideos;
    },

    uploadVideo: async (videoData) => {
        // Mock upload
        await delay(1500);

        // Determine status based on platforms
        // If Instagram or TikTok is present, it requires manual action
        const hasManualPlatform = videoData.platforms.includes('instagram') || videoData.platforms.includes('tiktok');
        let status = 'POSTED';

        if (videoData.scheduledFor) {
            status = 'SCHEDULED';
        } else if (hasManualPlatform) {
            status = 'MANUAL_REQUIRED';
        }

        const newVideo = {
            id: Date.now().toString(),
            ...videoData,
            status,
            thumbnail: 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=300&q=80', // Mock thumbnail
            createdAt: new Date().toISOString(),
            postedAt: status === 'POSTED' ? new Date().toISOString() : null,
        };

        // Simple local storage persistence for demo
        const videos = JSON.parse(localStorage.getItem('videos') || '[]');
        videos.unshift(newVideo);
        localStorage.setItem('videos', JSON.stringify(videos));

        return newVideo;
    },

    // Accounts
    getAccounts: async () => {
        await delay(300);
        const stored = localStorage.getItem('connected_accounts');
        if (stored) {
            return JSON.parse(stored);
        }
        return [
            { id: 'youtube', name: 'YouTube', connected: false },
            { id: 'facebook', name: 'Facebook', connected: false },
            { id: 'instagram', name: 'Instagram', connected: false },
            { id: 'tiktok', name: 'TikTok', connected: false },
            { id: 'linkedin', name: 'LinkedIn', connected: false },
        ];
    },

    // OAuth
    oauth: {
        initiateAuth: (platform) => {
            const config = OAUTH_CONFIG[platform];
            if (!config) {
                console.warn(`Platform ${platform} not configured for OAuth`);
                return;
            }

            const isMock = config.clientId.startsWith('YOUR_');
            const state = Math.random().toString(36).substring(7);
            localStorage.setItem('oauth_state', state);

            if (isMock) {
                console.log(`[Mock OAuth] Redirecting to ${platform} auth...`);
                setTimeout(() => {
                    const mockCode = `mock_code_${platform}_${Date.now()}`;
                    // Redirect back to same page with params
                    const redirectUrl = new URL(window.location.href);
                    redirectUrl.searchParams.set('code', mockCode);
                    redirectUrl.searchParams.set('state', state);
                    redirectUrl.searchParams.set('platform', platform);
                    window.location.href = redirectUrl.toString();
                }, 800);
                return;
            }

            const params = new URLSearchParams({
                client_id: config.clientId,
                redirect_uri: config.redirectUri,
                response_type: 'code',
                scope: config.scope,
                state: state,
            });

            window.location.href = `${config.authUrl}?${params.toString()}`;
        },

        handleCallback: async (platform, code) => {
            await delay(1000);
            const token = `access_token_${platform}_${Date.now()}`;
            localStorage.setItem(`token_${platform}`, token);

            let accounts = await api.getAccounts();
            accounts = accounts.map(acc =>
                acc.id === platform ? { ...acc, connected: true } : acc
            );
            localStorage.setItem('connected_accounts', JSON.stringify(accounts));
            return true;
        },

        disconnect: async (platform) => {
            await delay(500);
            localStorage.removeItem(`token_${platform}`);

            let accounts = await api.getAccounts();
            accounts = accounts.map(acc =>
                acc.id === platform ? { ...acc, connected: false } : acc
            );
            localStorage.setItem('connected_accounts', JSON.stringify(accounts));
            return true;
        }
    },

    // AI
    generateCaption: async (prompt) => {
        await delay(1000);
        return "🔥 Just dropped this viral masterpiece! You won't believe the results. Check it out now! #Viral #Trending #ContentCreator";
    }
};
