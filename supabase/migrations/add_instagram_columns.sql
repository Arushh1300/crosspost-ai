-- Migration: Add Instagram/Facebook OAuth columns to connected_accounts
-- Run this in your Supabase SQL Editor

-- Add columns if they don't exist yet
ALTER TABLE connected_accounts
    ADD COLUMN IF NOT EXISTS facebook_page_id TEXT,
    ADD COLUMN IF NOT EXISTS page_access_token TEXT,
    ADD COLUMN IF NOT EXISTS instagram_id TEXT,
    ADD COLUMN IF NOT EXISTS instagram_username TEXT;

-- Add a unique constraint to prevent duplicate Instagram connections per user
-- (safe to run even if constraint already exists)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'connected_accounts_user_platform_instagram_id_key'
    ) THEN
        ALTER TABLE connected_accounts
            ADD CONSTRAINT connected_accounts_user_platform_instagram_id_key
            UNIQUE (user_id, platform, instagram_id);
    END IF;
END$$;
