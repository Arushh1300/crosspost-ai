-- ================================================================
-- Migration: Fix YouTube OAuth architecture — clean upsert setup
-- Run this in: Supabase Dashboard → SQL Editor → Run
-- ================================================================

-- 1. Ensure all required columns exist
ALTER TABLE public.connected_accounts
    ADD COLUMN IF NOT EXISTS channel_id        text,
    ADD COLUMN IF NOT EXISTS channel_name      text,
    ADD COLUMN IF NOT EXISTS channel_thumbnail text,
    ADD COLUMN IF NOT EXISTS refresh_token     text,
    ADD COLUMN IF NOT EXISTS token_expires_at  bigint,
    ADD COLUMN IF NOT EXISTS updated_at        timestamptz DEFAULT now();

-- 2. Fix duplicate rows: keep only the most recent row per (user_id, platform)
--    This prevents the unique constraint below from failing on existing duplicates.
DELETE FROM public.connected_accounts ca
WHERE ca.id NOT IN (
    SELECT DISTINCT ON (user_id, platform) id
    FROM public.connected_accounts
    ORDER BY user_id, platform, created_at DESC NULLS LAST
);

-- 3. Drop the old constraint (if any) and create the clean one
ALTER TABLE public.connected_accounts
    DROP CONSTRAINT IF EXISTS connected_accounts_user_id_platform_key;

ALTER TABLE public.connected_accounts
    ADD CONSTRAINT connected_accounts_user_id_platform_key
    UNIQUE (user_id, platform);

-- 4. Ensure RLS is enabled with correct policies
ALTER TABLE public.connected_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert their own accounts" ON public.connected_accounts;
DROP POLICY IF EXISTS "Users can select their own accounts" ON public.connected_accounts;
DROP POLICY IF EXISTS "Users can update their own accounts" ON public.connected_accounts;
DROP POLICY IF EXISTS "Users can delete their own accounts" ON public.connected_accounts;

-- Allow the service role (edge function) to bypass RLS when upserting tokens.
-- Regular user reads/deletes still go through RLS.
CREATE POLICY "Users can insert their own accounts"
    ON public.connected_accounts FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can select their own accounts"
    ON public.connected_accounts FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own accounts"
    ON public.connected_accounts FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own accounts"
    ON public.connected_accounts FOR DELETE
    USING (auth.uid() = user_id);

-- ================================================================
-- ✅ After running, verify in Table Editor:
--    - Columns: user_id, platform, channel_id, channel_name,
--               channel_thumbnail, access_token, refresh_token,
--               token_expires_at, created_at, updated_at
--    - Unique constraint: connected_accounts_user_id_platform_key
--    - No duplicate (user_id, platform) rows remain
-- ================================================================
