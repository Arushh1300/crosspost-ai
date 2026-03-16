-- Run this in your Supabase SQL Editor (Dashboard → SQL Editor → New query)
-- Adds the unique constraint needed by the facebook-oauth Edge Function
-- so Facebook Pages can be upserted without duplicates.

-- 1. Ensure columns exist on connected_accounts
ALTER TABLE connected_accounts
  ADD COLUMN IF NOT EXISTS facebook_page_id TEXT,
  ADD COLUMN IF NOT EXISTS page_access_token TEXT,
  ADD COLUMN IF NOT EXISTS instagram_id TEXT,
  ADD COLUMN IF NOT EXISTS instagram_username TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Unique constraint for Facebook Pages (platform = 'facebook')
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'uq_connected_accounts_fb_page'
  ) THEN
    ALTER TABLE connected_accounts
      ADD CONSTRAINT uq_connected_accounts_fb_page
      UNIQUE (user_id, platform, facebook_page_id);
  END IF;
END$$;

-- 3. Unique constraint for Instagram accounts (platform = 'instagram')
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'uq_connected_accounts_ig'
  ) THEN
    ALTER TABLE connected_accounts
      ADD CONSTRAINT uq_connected_accounts_ig
      UNIQUE (user_id, platform, instagram_id);
  END IF;
END$$;
