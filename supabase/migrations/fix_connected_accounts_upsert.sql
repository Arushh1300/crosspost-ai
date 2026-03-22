-- ================================================================
-- Migration: Fix connected_accounts for YouTube OAuth upsert
-- ⚠️  Run this in Supabase Dashboard → SQL Editor
-- ================================================================

-- 1. Add updated_at column if it doesn't exist (used by upsert)
alter table public.connected_accounts
    add column if not exists updated_at timestamptz default now();

-- 2. Add refresh_token column if it doesn't exist
alter table public.connected_accounts
    add column if not exists refresh_token text;

-- 3. Add channel_thumbnail column if it doesn't exist
alter table public.connected_accounts
    add column if not exists channel_thumbnail text;

-- 4. Add token_expires_at as BIGINT (Unix ms epoch — e.g. Date.now() + expires_in * 1000)
--    NOT timestamptz — the frontend stores a numeric ms timestamp, not an ISO string.
alter table public.connected_accounts
    add column if not exists token_expires_at bigint;

-- If the column already exists as timestamptz, convert it to bigint:
-- (Safe to run — does nothing if column is already bigint)
do $$
begin
    if exists (
        select 1 from information_schema.columns
        where table_schema = 'public'
          and table_name   = 'connected_accounts'
          and column_name  = 'token_expires_at'
          and data_type    = 'timestamp with time zone'
    ) then
        alter table public.connected_accounts
            alter column token_expires_at type bigint
            using extract(epoch from token_expires_at)::bigint * 1000;
    end if;
end $$;

-- ================================================================
-- UNIQUE CONSTRAINT — required for upsert onConflict: 'user_id,platform'
--
-- ⚠️  IMPORTANT: By default, a user may connect MULTIPLE YouTube
-- channels (multi-account). If you want to allow that, use the
-- OPTION B constraint below (user_id, platform, channel_id) instead.
--
-- OPTION A: One connection per platform per user (simpler)
-- ================================================================
alter table public.connected_accounts
    drop constraint if exists connected_accounts_user_id_platform_key;

alter table public.connected_accounts
    add constraint connected_accounts_user_id_platform_key
    unique (user_id, platform);

-- ================================================================
-- OPTION B (uncomment if you want multi-channel support):
-- Each channel gets its own row, conflict on (user_id, channel_id)
-- ================================================================
-- alter table public.connected_accounts
--     drop constraint if exists connected_accounts_user_id_channel_id_key;
-- alter table public.connected_accounts
--     add constraint connected_accounts_user_id_channel_id_key
--     unique (user_id, channel_id);

-- ================================================================
-- 4. RLS policies (add if missing)
-- ================================================================
alter table public.connected_accounts enable row level security;

drop policy if exists "Users can insert their own accounts"  on public.connected_accounts;
drop policy if exists "Users can select their own accounts"  on public.connected_accounts;
drop policy if exists "Users can update their own accounts"  on public.connected_accounts;
drop policy if exists "Users can delete their own accounts"  on public.connected_accounts;

create policy "Users can insert their own accounts"
    on public.connected_accounts for insert
    with check (auth.uid() = user_id);

create policy "Users can select their own accounts"
    on public.connected_accounts for select
    using (auth.uid() = user_id);

create policy "Users can update their own accounts"
    on public.connected_accounts for update
    using (auth.uid() = user_id);

create policy "Users can delete their own accounts"
    on public.connected_accounts for delete
    using (auth.uid() = user_id);

-- ================================================================
-- ✅ After running:
--    Supabase → Table Editor → connected_accounts
--    Verify columns: user_id, platform, channel_id, channel_name,
--                    channel_thumbnail, access_token, refresh_token,
--                    created_at, updated_at
--    Verify unique constraint: connected_accounts_user_id_platform_key
-- ================================================================
