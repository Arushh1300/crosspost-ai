export const API_BASE_URL = 'http://localhost:8081';

export const OAUTH_CONFIG = {
    youtube: {
        authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
        clientId: 'YOUR_GOOGLE_CLIENT_ID', // Replace with real ID
        scope: 'https://www.googleapis.com/auth/youtube.upload',
        redirectUri: 'http://localhost:5173/accounts',
    },
    facebook: {
        authUrl: 'https://www.facebook.com/v18.0/dialog/oauth',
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
