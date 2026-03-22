-- ============================================================
-- Settings tables migration
-- Supabase SQL Editor → Run this once
-- ============================================================

-- ── 1. profiles ─────────────────────────────────────────────
-- Stores displayable user profile data (separate from auth.users)
create table if not exists public.profiles (
    id          uuid primary key references auth.users(id) on delete cascade,
    full_name   text,
    avatar_url  text,
    updated_at  timestamptz default now()
);

alter table public.profiles enable row level security;

-- Users can only read/write their own row
drop policy if exists "profiles_self_select" on public.profiles;
drop policy if exists "profiles_self_upsert" on public.profiles;

create policy "profiles_self_select"
    on public.profiles for select
    using (auth.uid() = id);

create policy "profiles_self_upsert"
    on public.profiles for all
    using (auth.uid() = id)
    with check (auth.uid() = id);

-- ── 2. user_settings ────────────────────────────────────────
-- Stores per-user app preferences, upload defaults, AI, automation
create table if not exists public.user_settings (
    id                      uuid primary key default gen_random_uuid(),
    user_id                 uuid unique references auth.users(id) on delete cascade,

    -- Upload defaults
    default_visibility      text    default 'public'  check (default_visibility in ('public','private','unlisted')),
    default_title_template  text    default '',
    default_description     text    default '',
    default_tags            text    default '',         -- comma-separated

    -- AI settings
    ai_auto_title           boolean default false,
    ai_auto_description     boolean default false,
    ai_tone                 text    default 'professional' check (ai_tone in ('viral','professional','casual')),

    -- Automation settings
    auto_post_after_upload  boolean default false,
    retry_failed_uploads    boolean default false,

    -- Preferences
    timezone                text    default 'Asia/Kolkata',

    updated_at              timestamptz default now()
);

alter table public.user_settings enable row level security;

drop policy if exists "user_settings_self_select" on public.user_settings;
drop policy if exists "user_settings_self_upsert" on public.user_settings;

create policy "user_settings_self_select"
    on public.user_settings for select
    using (auth.uid() = user_id);

create policy "user_settings_self_upsert"
    on public.user_settings for all
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

-- ── 3. Supabase Storage: avatars bucket ─────────────────────
-- Only run if the bucket doesn't already exist.
-- If it does exist, this is a no-op.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- Allow authenticated users to upload into their own folder (avatars/<user_id>/*)
drop policy if exists "avatar_upload" on storage.objects;
drop policy if exists "avatar_read"   on storage.objects;
drop policy if exists "avatar_delete" on storage.objects;

create policy "avatar_upload"
    on storage.objects for insert
    to authenticated
    with check (
        bucket_id = 'avatars'
        and (storage.foldername(name))[1] = auth.uid()::text
    );

create policy "avatar_read"
    on storage.objects for select
    using (bucket_id = 'avatars');

create policy "avatar_delete"
    on storage.objects for delete
    to authenticated
    using (
        bucket_id = 'avatars'
        and (storage.foldername(name))[1] = auth.uid()::text
    );
