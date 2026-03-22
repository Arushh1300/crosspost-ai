-- ================================================================
-- Add channel_name and channel_id to the posts table
-- Run in: Supabase Dashboard → SQL Editor → Run
-- ================================================================
-- These columns let the dashboard display which specific YouTube
-- channel a video was uploaded to (instead of just "YouTube").

ALTER TABLE public.posts
    ADD COLUMN IF NOT EXISTS channel_id   text,
    ADD COLUMN IF NOT EXISTS channel_name text;

-- Optional index for filtering posts by channel
CREATE INDEX IF NOT EXISTS posts_channel_id_idx
    ON public.posts (channel_id)
    WHERE channel_id IS NOT NULL;
