require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { OpenAI } = require('openai');

const app = express();
app.use(cors());
app.use(express.json());

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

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
    const { content, platforms } = req.body; // platforms is an array of strings like ['Instagram', 'LinkedIn']

    if (!content || !platforms || !platforms.length) {
        return res.status(400).json({ error: 'Content and at least one platform are required.' });
    }

    try {
        const results = {};

        // Generate for all selected platforms in parallel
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

const PORT = 8081;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
