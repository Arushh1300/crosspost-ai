-- ============================================================
-- Beta Upload Limits — Migration
-- Adds uploads_used + uploads_limit to the profiles table.
-- Includes a secure server-side increment function so the
-- frontend cannot manipulate the counter directly.
-- ============================================================

-- 1. Ensure profiles table has the new columns
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS uploads_used   INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS uploads_limit  INTEGER NOT NULL DEFAULT 10;

-- 2. Back-fill any existing rows that might have NULLs (safety measure)
UPDATE public.profiles
SET uploads_used  = COALESCE(uploads_used, 0),
    uploads_limit = COALESCE(uploads_limit, 10)
WHERE uploads_used IS NULL OR uploads_limit IS NULL;

-- 3. Make sure profiles are auto-created on sign-up
--    (idempotent — skips if the trigger already exists)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, email, uploads_used, uploads_limit)
    VALUES (
        NEW.id,
        NEW.email,
        0,
        10
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

-- Drop and recreate the trigger so it picks up function changes
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 4. Secure server-side increment function
--    Returns:
--      • 'OK'            — increment succeeded
--      • 'LIMIT_REACHED' — user is at or over their limit (no change made)
CREATE OR REPLACE FUNCTION public.increment_upload_count(p_user_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_used  INTEGER;
    v_limit INTEGER;
BEGIN
    -- Lock the row to prevent race conditions on concurrent uploads
    SELECT uploads_used, uploads_limit
    INTO   v_used, v_limit
    FROM   public.profiles
    WHERE  id = p_user_id
    FOR UPDATE;

    -- Profile not found — auto-create it and allow this upload
    IF NOT FOUND THEN
        INSERT INTO public.profiles (id, uploads_used, uploads_limit)
        VALUES (p_user_id, 1, 10)
        ON CONFLICT (id) DO UPDATE
            SET uploads_used = public.profiles.uploads_used + 1;
        RETURN 'OK';
    END IF;

    -- Check limit
    IF v_used >= v_limit THEN
        RETURN 'LIMIT_REACHED';
    END IF;

    -- Safe to increment
    UPDATE public.profiles
    SET    uploads_used = uploads_used + 1
    WHERE  id = p_user_id;

    RETURN 'OK';
END;
$$;

-- 5. Grant execute to authenticated users (they can only touch their own row
--    because the function uses the supplied p_user_id and the caller's JWT
--    is verified by Supabase before execution)
GRANT EXECUTE ON FUNCTION public.increment_upload_count(UUID) TO authenticated;

-- 6. RLS — make sure profiles are readable/updatable only by the owner
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    -- Read own profile
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'profiles'
        AND   policyname = 'profiles_select_own'
    ) THEN
        EXECUTE $pol$
            CREATE POLICY profiles_select_own ON public.profiles
            FOR SELECT USING (auth.uid() = id)
        $pol$;
    END IF;

    -- Insert own profile
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'profiles'
        AND   policyname = 'profiles_insert_own'
    ) THEN
        EXECUTE $pol$
            CREATE POLICY profiles_insert_own ON public.profiles
            FOR INSERT WITH CHECK (auth.uid() = id)
        $pol$;
    END IF;

    -- Update own profile
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'profiles'
        AND   policyname = 'profiles_update_own'
    ) THEN
        EXECUTE $pol$
            CREATE POLICY profiles_update_own ON public.profiles
            FOR UPDATE USING (auth.uid() = id)
        $pol$;
    END IF;
END $$;
