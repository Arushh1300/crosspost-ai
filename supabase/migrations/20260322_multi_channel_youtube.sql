-- ================================================================
-- Migration: Multi-channel YouTube support + token refresh columns
-- Run in: Supabase Dashboard → SQL Editor → Run
-- ================================================================

-- 1. Ensure all required columns exist
ALTER TABLE public.connected_accounts
    ADD COLUMN IF NOT EXISTS channel_id        text,
    ADD COLUMN IF NOT EXISTS channel_name      text,
    ADD COLUMN IF NOT EXISTS channel_thumbnail text,
    ADD COLUMN IF NOT EXISTS account_name      text,
    ADD COLUMN IF NOT EXISTS refresh_token     text,
    ADD COLUMN IF NOT EXISTS token_expires_at  bigint,
    ADD COLUMN IF NOT EXISTS updated_at        timestamptz DEFAULT now();

-- 2. Remove the old single-channel constraint (user_id, platform)
--    so we can replace it with the multi-channel one below.
ALTER TABLE public.connected_accounts
    DROP CONSTRAINT IF EXISTS connected_accounts_user_id_platform_key;

-- 3. Remove any duplicate (user_id, platform, channel_id) rows before
--    adding the new constraint. Keep only the most-recently-updated row.
DELETE FROM public.connected_accounts ca
WHERE ca.id NOT IN (
    SELECT DISTINCT ON (user_id, platform, channel_id) id
    FROM public.connected_accounts
    ORDER BY user_id, platform, channel_id, updated_at DESC NULLS LAST
);

-- 4. Create the multi-channel unique constraint:
--    One row per (user_id, platform, channel_id).
--    A user can connect multiple YouTube channels.
ALTER TABLE public.connected_accounts
    ADD CONSTRAINT connected_accounts_user_platform_channel_key
    UNIQUE (user_id, platform, channel_id);

-- 5. RLS policies — ensure the service role (edge function) bypasses RLS
--    while regular users can still CRUD their own rows.
ALTER TABLE public.connected_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert their own accounts"  ON public.connected_accounts;
DROP POLICY IF EXISTS "Users can select their own accounts"  ON public.connected_accounts;
DROP POLICY IF EXISTS "Users can update their own accounts"  ON public.connected_accounts;
DROP POLICY IF EXISTS "Users can delete their own accounts"  ON public.connected_accounts;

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
--    Columns: user_id, platform, channel_id, channel_name,
--             channel_thumbnail, account_name, access_token,
--             refresh_token, token_expires_at, created_at, updated_at
--    Constraint: connected_accounts_user_platform_channel_key
--                UNIQUE (user_id, platform, channel_id)
-- ================================================================
