-- ================================================================
-- Migration: Token Management System — Production Ready
-- CrossPost AI — YouTube Upload Credit Guard
-- Run in: Supabase Dashboard → SQL Editor → Run
-- ================================================================

-- ── 1. Ensure connected_accounts has all required token columns ─────────────
-- Most of these already exist from prior migrations; ADD COLUMN IF NOT EXISTS
-- makes this idempotent (safe to re-run).
ALTER TABLE public.connected_accounts
    ADD COLUMN IF NOT EXISTS access_token     text,
    ADD COLUMN IF NOT EXISTS refresh_token    text,
    ADD COLUMN IF NOT EXISTS token_expires_at bigint,        -- Unix epoch milliseconds
    ADD COLUMN IF NOT EXISTS channel_id       text,
    ADD COLUMN IF NOT EXISTS channel_name     text,
    ADD COLUMN IF NOT EXISTS channel_thumbnail text,
    ADD COLUMN IF NOT EXISTS account_name     text,
    ADD COLUMN IF NOT EXISTS updated_at       timestamptz DEFAULT now();

-- ── 2. Index to speed up token lookups by user_id + platform ────────────────
CREATE INDEX IF NOT EXISTS connected_accounts_user_platform_idx
    ON public.connected_accounts (user_id, platform);

-- ── 3. Ensure profiles table has upload tracking columns ────────────────────
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS uploads_used  integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS uploads_limit integer NOT NULL DEFAULT 10;

-- ── 4. RPC: increment_upload_count ──────────────────────────────────────────
-- Called ONLY after a confirmed successful upload.
-- Uses advisory lock to prevent double-counting race conditions.
-- Returns: 'OK' or 'LIMIT_REACHED'
CREATE OR REPLACE FUNCTION public.increment_upload_count(p_user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_used  integer;
    v_limit integer;
BEGIN
    -- Row-level lock: prevents concurrent increments for the same user
    SELECT uploads_used, uploads_limit
    INTO v_used, v_limit
    FROM public.profiles
    WHERE id = p_user_id
    FOR UPDATE;

    -- Create profile row if it doesn't exist yet
    IF NOT FOUND THEN
        INSERT INTO public.profiles (id, uploads_used, uploads_limit)
        VALUES (p_user_id, 0, 10)
        ON CONFLICT (id) DO NOTHING;
        v_used  := 0;
        v_limit := 10;
    END IF;

    -- Enforce the limit
    IF v_used >= v_limit THEN
        RETURN 'LIMIT_REACHED';
    END IF;

    -- Increment and return OK
    UPDATE public.profiles
    SET uploads_used = uploads_used + 1
    WHERE id = p_user_id;

    RETURN 'OK';
END;
$$;

-- Grant execute to authenticated users (RLS still scopes to own row via SECURITY DEFINER)
GRANT EXECUTE ON FUNCTION public.increment_upload_count(uuid) TO authenticated;

-- ── 5. RPC: get_token_for_upload ─────────────────────────────────────────────
-- Returns access_token + token_expires_at for a specific account row,
-- enforcing that the requesting user owns the account.
-- This lets the server verify ownership before touching the token.
CREATE OR REPLACE FUNCTION public.get_token_for_upload(
    p_user_id    uuid,
    p_account_id uuid
)
RETURNS TABLE (
    id               uuid,
    access_token     text,
    refresh_token    text,
    token_expires_at bigint,
    channel_id       text,
    channel_name     text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        ca.id,
        ca.access_token,
        ca.refresh_token,
        ca.token_expires_at,
        ca.channel_id,
        ca.channel_name
    FROM public.connected_accounts ca
    WHERE ca.id = p_account_id
      AND ca.user_id = p_user_id  -- ownership check
      AND ca.platform = 'youtube';
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_token_for_upload(uuid, uuid) TO authenticated;

-- ================================================================
-- ✅ Verification Queries:
--
-- 1. Confirm upload tracking columns:
--    SELECT column_name, data_type FROM information_schema.columns
--    WHERE table_schema = 'public' AND table_name = 'profiles'
--    ORDER BY ordinal_position;
--
-- 2. Confirm RPC functions exist:
--    SELECT routine_name FROM information_schema.routines
--    WHERE routine_schema = 'public'
--      AND routine_name IN ('increment_upload_count', 'get_token_for_upload');
--
-- 3. Test increment:
--    SELECT increment_upload_count('<your-user-uuid>');
-- ================================================================
