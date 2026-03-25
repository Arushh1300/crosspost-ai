require('dotenv').config();
const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');

// ── YouTube upload + token management routes ──
const youtubeRouter = require('./routes/youtube');

const app = express();
app.use(cors());
app.use(express.json());

// ── Mount routers ─────────────────────────────────────────────────────────
app.use('/api/youtube', youtubeRouter);

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

// ── Supabase admin client (server-side; service-role key never reaches frontend) ──
let supabaseAdmin = null;
try {
    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        const { createClient } = require('@supabase/supabase-js');
        supabaseAdmin = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_SERVICE_ROLE_KEY
        );
    }
} catch (_) { /* optional dependency */ }

// Platform-Specific Prompt Logic
const generatePlatformCaption = async (platform, content) => {
    let prompt = `You are a platform-specific content optimization expert. Rewrite the following content specifically for the platform "${platform}".`;

    switch (platform.toLowerCase()) {
        case 'instagram':
            prompt += `
            Rules:
            - Strong emotional hook in first 2 lines
            - Use line breaks
            - Add relevant emojis (not excessive)
            - Add CTA at end
            - Add 5 relevant hashtags`;
            break;
        case 'linkedin':
            prompt += `
            Rules:
            - Professional storytelling tone
            - Short paragraphs
            - No emojis
            - Add thought-provoking ending question
            - No hashtags`;
            break;
        case 'x':
        case 'twitter':
            prompt += `
            Rules:
            - Under 280 characters
            - Punchy and bold
            - No fluff
            - No hashtags`;
            break;
        case 'youtube shorts':
        case 'youtube':
            prompt += `
            Rules:
            - Create SEO optimized title
            - Write short engaging description
            - Add 3 relevant keywords`;
            break;
        default:
            prompt += `
            Rules:
            - Optimize for engagement
            - Clear and concise`;
    }

    prompt += `\n\nContent:\n${content}`;

    try {
        const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.7,
            max_tokens: 500,
        });
        return response.choices[0].message.content.trim();
    } catch (error) {
        console.error(`Error generating for ${platform}:`, error);
        throw error;
    }
};

app.post('/generate-captions', async (req, res) => {
    const { content, platforms } = req.body;

    if (!content || !platforms || !platforms.length) {
        return res.status(400).json({ error: 'Content and at least one platform are required.' });
    }

    try {
        const results = {};
        await Promise.all(platforms.map(async (platform) => {
            const caption = await generatePlatformCaption(platform, content);
            results[platform.toLowerCase()] = caption;
        }));
        res.json({ captions: results });
    } catch (error) {
        console.error('Generation flow error:', error);
        res.status(500).json({ error: 'Failed to generate captions.' });
    }
});

app.post('/generate-hooks', async (req, res) => {
    const { content } = req.body;

    if (!content) {
        return res.status(400).json({ error: 'Content is required.' });
    }

    const prompt = `
    Analyze the content below.
    Generate 5 high-converting hook variations designed to maximize engagement.
    
    Rules:
    - Short
    - Pattern interrupt style
    - Curiosity-driven
    - Suitable for social media
    - Output ONLY the 5 hooks in a numbered list

    Content:
    ${content}
    `;

    try {
        const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.8,
            max_tokens: 300,
        });

        const hooks = response.choices[0].message.content.trim();
        res.json({ hooks: hooks });
    } catch (error) {
        console.error('Hook generation error:', error);
        res.status(500).json({ error: 'Failed to generate hooks.' });
    }
});

/* ================================================================
   POST /api/ai-optimize-content
   Generates platform-specific titles, captions & hashtags via AI.
   ================================================================ */
app.post('/api/ai-optimize-content', async (req, res) => {
    const {
        videoTitle,
        videoDescription = '',
        platforms = ['youtube', 'instagram', 'linkedin', 'twitter'],
        userId,
    } = req.body;

    if (!videoTitle || !String(videoTitle).trim()) {
        return res.status(400).json({ error: 'videoTitle is required.' });
    }

    const context = `Title: ${videoTitle}\nDescription: ${videoDescription}`;

    const systemPrompt = `You are an expert social media content strategist.
Given a video title and description, generate optimized content for each requested platform.
Return ONLY a valid JSON object with no markdown, no explanation, and no code fences.
JSON shape (include only requested platforms):
{
  "youtube":   { "title": "", "description": "", "hashtags": [] },
  "instagram": { "caption": "", "hashtags": [] },
  "linkedin":  { "caption": "", "hashtags": [] },
  "twitter":   { "caption": "", "hashtags": [] }
}
Rules:
- youtube:   SEO title (max 100 chars), description (150-300 words), 5-10 hashtags (no # symbol)
- instagram: emoji-rich caption with a viral hook in line 1, strong CTA, 8-15 hashtags (no # symbol)
- linkedin:  professional short-story intro, no emojis, closing thought-provoking question, 3-5 hashtags (no # symbol)
- twitter:   punchy tweet under 260 chars with a strong hook, 3-5 hashtags (no # symbol)`;

    try {
        const response = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user',   content: `Platforms: ${platforms.join(', ')}\n\n${context}` },
            ],
            temperature: 0.75,
            max_tokens: 1800,
            response_format: { type: 'json_object' },
        });

        let optimized;
        try {
            optimized = JSON.parse(response.choices[0].message.content.trim());
        } catch {
            return res.status(500).json({ error: 'AI returned invalid JSON. Please retry.' });
        }

        // ── Persist to Supabase (non-fatal if DB not configured) ──
        if (userId && supabaseAdmin) {
            supabaseAdmin.from('ai_content_optimizer').insert({
                user_id:             userId,
                video_title:         videoTitle,
                youtube_title:       optimized.youtube?.title       || null,
                youtube_description: optimized.youtube?.description || null,
                instagram_caption:   optimized.instagram?.caption   || null,
                linkedin_caption:    optimized.linkedin?.caption    || null,
                twitter_caption:     optimized.twitter?.caption     || null,
            }).then(({ error }) => {
                if (error) console.warn('DB save skipped:', error.message);
            });
        }

        res.json(optimized);
    } catch (error) {
        console.error('AI optimize error:', error);
        res.status(500).json({ error: 'Failed to optimize content. Please retry.' });
    }
});

const PORT = 8081;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
