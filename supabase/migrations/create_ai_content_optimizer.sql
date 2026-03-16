-- ================================================================
-- Migration: Create ai_content_optimizer table
-- Run this in your Supabase SQL Editor or as a migration file.
-- ================================================================

create table if not exists public.ai_content_optimizer (
    id                   uuid primary key default gen_random_uuid(),
    user_id              uuid references auth.users(id) on delete cascade,
    video_title          text not null,
    youtube_title        text,
    youtube_description  text,
    instagram_caption    text,
    linkedin_caption     text,
    twitter_caption      text,
    created_at           timestamptz default now() not null
);

-- Enable RLS
alter table public.ai_content_optimizer enable row level security;

-- Users can only read/write their own rows
create policy "Users can insert their own optimizer results"
    on public.ai_content_optimizer for insert
    with check (auth.uid() = user_id);

create policy "Users can read their own optimizer results"
    on public.ai_content_optimizer for select
    using (auth.uid() = user_id);

create policy "Users can delete their own optimizer results"
    on public.ai_content_optimizer for delete
    using (auth.uid() = user_id);

-- Index for fast per-user lookups
create index if not exists ai_content_optimizer_user_id_idx
    on public.ai_content_optimizer (user_id, created_at desc);
