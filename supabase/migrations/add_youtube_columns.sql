-- Add missing columns for YouTube connection
ALTER TABLE public.connected_accounts 
ADD COLUMN IF NOT EXISTS channel_id text,
ADD COLUMN IF NOT EXISTS channel_name text,
ADD COLUMN IF NOT EXISTS channel_thumbnail text;
