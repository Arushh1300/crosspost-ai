-- ================================================================
-- Backfill channel_name and channel_id for existing posts
-- Run in: Supabase Dashboard → SQL Editor → Run
-- ================================================================
-- Old posts were inserted without channel_name because the upload
-- code didn't pass those fields. This SQL joins posts → connected_accounts
-- on channel_id to fill in the blanks for any rows that have a
-- channel_id but are missing the channel_name.

-- ── 1. Backfill using channel_id match (most precise) ─────────────────────
UPDATE public.posts p
SET    channel_name = ca.channel_name
FROM   public.connected_accounts ca
WHERE  p.user_id      = ca.user_id        -- same user
  AND  p.platform     = 'youtube'
  AND  p.channel_id   = ca.channel_id     -- matched by channel
  AND  p.channel_name IS NULL             -- only fix the blanks
  AND  ca.channel_name IS NOT NULL;

-- ── 2. Fallback: posts with no channel_id — match on user's first YT account
-- If a user only has one YouTube account, we can safely assign it.
UPDATE public.posts p
SET
    channel_id   = ca.channel_id,
    channel_name = ca.channel_name
FROM (
    -- Only users who have exactly ONE connected YouTube account
    SELECT user_id, channel_id, channel_name
    FROM   public.connected_accounts
    WHERE  platform = 'youtube'
    GROUP BY user_id, channel_id, channel_name
    HAVING COUNT(*) FILTER (WHERE platform = 'youtube') <= 1
           OR COUNT(DISTINCT channel_id) OVER (PARTITION BY user_id) = 1
) ca
WHERE  p.user_id      = ca.user_id
  AND  p.platform     = 'youtube'
  AND  p.channel_id   IS NULL            -- only fix rows with no channel_id
  AND  ca.channel_name IS NOT NULL;

-- ── Verify ─────────────────────────────────────────────────────────────────
-- Run this to check results:
-- SELECT id, title, platform, channel_id, channel_name
-- FROM public.posts
-- WHERE platform = 'youtube'
-- ORDER BY created_at DESC
-- LIMIT 20;
