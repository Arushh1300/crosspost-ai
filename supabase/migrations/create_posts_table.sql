-- ================================================================
-- Migration: Create posts table (minimal schema — matches actual DB)
-- ⚠️  Run this in your Supabase SQL Editor (Dashboard → SQL Editor)
-- ================================================================

-- 1. Create the table — only the 4 columns that actually exist + id + created_at
create table if not exists public.posts (
    id         uuid primary key default gen_random_uuid(),
    user_id    uuid references auth.users(id) on delete cascade not null,
    title      text,
    video_url  text,
    platform   text,           -- e.g. 'youtube', 'instagram', 'facebook', 'linkedin'
    created_at timestamptz default now() not null
);

-- 2. Enable RLS
alter table public.posts enable row level security;

-- 3. Drop existing policies before recreating (safe to re-run)
drop policy if exists "Users can insert their own posts"  on public.posts;
drop policy if exists "Users can select their own posts"  on public.posts;
drop policy if exists "Users can update their own posts"  on public.posts;
drop policy if exists "Users can delete their own posts"  on public.posts;

-- 4. INSERT policy — user can only insert rows where user_id matches their own auth UID
create policy "Users can insert their own posts"
    on public.posts for insert
    with check (auth.uid() = user_id);

-- 5. SELECT policy — user can only read their own rows
create policy "Users can select their own posts"
    on public.posts for select
    using (auth.uid() = user_id);

-- 6. UPDATE policy
create policy "Users can update their own posts"
    on public.posts for update
    using (auth.uid() = user_id);

-- 7. DELETE policy
create policy "Users can delete their own posts"
    on public.posts for delete
    using (auth.uid() = user_id);

-- 8. Index for fast per-user queries (newest first)
create index if not exists posts_user_id_created_at_idx
    on public.posts (user_id, created_at desc);

-- ================================================================
-- ✅ After running this SQL:
--    1. Go to Supabase → Table Editor → posts
--       Verify columns: id, user_id, title, video_url, platform, created_at
--    2. Go to Authentication → Policies
--       Verify 4 policies exist on the posts table
-- ================================================================
