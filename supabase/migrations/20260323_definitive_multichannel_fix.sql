-- ================================================================
-- DEFINITIVE FIX: connected_accounts multi-channel constraint
-- ================================================================
-- This migration is IDEMPOTENT — safe to run multiple times.
-- It cleans up ALL old conflicting constraints from prior migrations
-- and establishes the single correct constraint for multi-channel support.
--
-- Run in: Supabase Dashboard → SQL Editor → Run
-- ================================================================

-- ── 1. Ensure all required columns exist ───────────────────────────────────
ALTER TABLE public.connected_accounts
    ADD COLUMN IF NOT EXISTS channel_id        text,
    ADD COLUMN IF NOT EXISTS channel_name      text,
    ADD COLUMN IF NOT EXISTS channel_thumbnail text,
    ADD COLUMN IF NOT EXISTS account_name      text,
    ADD COLUMN IF NOT EXISTS refresh_token     text,
    ADD COLUMN IF NOT EXISTS token_expires_at  bigint,
    ADD COLUMN IF NOT EXISTS updated_at        timestamptz DEFAULT now();

-- ── 2. Fix token_expires_at type if it was created as timestamptz ──────────
-- Prior migrations may have created it as timestamptz; we need bigint.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name   = 'connected_accounts'
          AND column_name  = 'token_expires_at'
          AND data_type    = 'timestamp with time zone'
    ) THEN
        ALTER TABLE public.connected_accounts
            ALTER COLUMN token_expires_at TYPE bigint
            USING EXTRACT(EPOCH FROM token_expires_at)::bigint * 1000;
    END IF;
END $$;

-- ── 3. Drop ALL old constraints — regardless of which migrations were run ───
-- We unconditionally drop every constraint name that any prior migration
-- may have created. IF NOT EXISTS makes each DROP a no-op if already absent.
ALTER TABLE public.connected_accounts
    DROP CONSTRAINT IF EXISTS connected_accounts_user_id_platform_key,
    DROP CONSTRAINT IF EXISTS connected_accounts_user_platform_channel_key,
    DROP CONSTRAINT IF EXISTS connected_accounts_user_id_channel_id_key,
    DROP CONSTRAINT IF EXISTS unique_user_platform;

-- ── 4. Deduplicate: keep only the latest row per (user_id, platform, channel_id)
-- This runs BEFORE adding the new constraint so it can never fail on
-- pre-existing duplicate rows.
DELETE FROM public.connected_accounts
WHERE id NOT IN (
    SELECT DISTINCT ON (user_id, platform, COALESCE(channel_id, ''))
        id
    FROM public.connected_accounts
    ORDER BY
        user_id,
        platform,
        COALESCE(channel_id, ''),
        COALESCE(updated_at, '1970-01-01'::timestamptz) DESC
);

-- ── 5. Add the definitive multi-channel constraint ─────────────────────────
-- One row per (user_id, platform, channel_id).
-- Reconnecting the same channel → upsert updates the row.
-- Connecting a new channel → inserts a new row.
-- This is what youtube-oauth edge function uses in onConflict.
ALTER TABLE public.connected_accounts
    ADD CONSTRAINT connected_accounts_user_platform_channel_key
    UNIQUE (user_id, platform, channel_id);

-- ── 6. RLS — fresh, clean policies ────────────────────────────────────────
ALTER TABLE public.connected_accounts ENABLE ROW LEVEL SECURITY;

-- Drop old policy names from all previous migrations
DROP POLICY IF EXISTS "Users can insert their own accounts" ON public.connected_accounts;
DROP POLICY IF EXISTS "Users can select their own accounts" ON public.connected_accounts;
DROP POLICY IF EXISTS "Users can update their own accounts" ON public.connected_accounts;
DROP POLICY IF EXISTS "Users can delete their own accounts" ON public.connected_accounts;
DROP POLICY IF EXISTS "connected_accounts_self_select"     ON public.connected_accounts;
DROP POLICY IF EXISTS "connected_accounts_self_insert"     ON public.connected_accounts;
DROP POLICY IF EXISTS "connected_accounts_self_update"     ON public.connected_accounts;
DROP POLICY IF EXISTS "connected_accounts_self_delete"     ON public.connected_accounts;

-- Service-role key (used by edge functions) bypasses RLS automatically.
-- These policies apply to anon/authenticated roles only.
CREATE POLICY "Users can select their own accounts"
    ON public.connected_accounts FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own accounts"
    ON public.connected_accounts FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own accounts"
    ON public.connected_accounts FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own accounts"
    ON public.connected_accounts FOR DELETE
    USING (auth.uid() = user_id);

-- ================================================================
-- ✅ Verification queries — run these after the migration to confirm:
--
-- 1. Confirm the constraint exists:
--    SELECT conname, pg_get_constraintdef(oid)
--    FROM pg_constraint
--    WHERE conrelid = 'public.connected_accounts'::regclass
--      AND contype = 'u';
--
-- 2. Confirm no old constraints remain:
--    (should show ONLY connected_accounts_user_platform_channel_key)
--
-- 3. Confirm table structure:
--    SELECT column_name, data_type
--    FROM information_schema.columns
--    WHERE table_schema = 'public'
--      AND table_name = 'connected_accounts'
--    ORDER BY ordinal_position;
-- ================================================================
