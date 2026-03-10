export const API_BASE_URL = 'http://localhost:8081';

export const OAUTH_CONFIG = {
    youtube: {
        authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
        clientId: 'YOUR_GOOGLE_CLIENT_ID', // Replace with real ID
        scope: 'https://www.googleapis.com/auth/youtube.upload',
        redirectUri: 'http://localhost:5173/accounts',
    },
    instagram: {
        authUrl: 'https://www.facebook.com/v21.0/dialog/oauth',
        clientId: import.meta.env.VITE_FACEBOOK_APP_ID || 'YOUR_FB_APP_ID',
        // instagram_basic + instagram_content_publish + pages_show_list + pages_read_engagement
        scope: 'instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement',
        redirectUri: `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'}/instagram-callback`,
    },
    facebook: {
        authUrl: 'https://www.facebook.com/v21.0/dialog/oauth',
        clientId: 'YOUR_FB_CLIENT_ID',
        scope: 'pages_show_list,pages_read_engagement,pages_manage_posts',
        redirectUri: 'http://localhost:5173/accounts',
    },
    linkedin: {
        authUrl: 'https://www.linkedin.com/oauth/v2/authorization',
        clientId: 'YOUR_LINKEDIN_CLIENT_ID',
        scope: 'w_member_social',
        redirectUri: 'http://localhost:5173/accounts',
    }
};
