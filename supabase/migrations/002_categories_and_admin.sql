-- ============================================================================
-- OHIS Cyber Space — Phase 4 Migration: Dynamic Service Categories & Admin
-- Safe to run on top of 001_phase3_schema.sql (fully idempotent)
-- ============================================================================

create table if not exists public.service_categories (
  id text primary key,
  name text not null unique,
  display_title text not null,
  description text not null,
  image_url text,
  image_alt text,
  icon_key text not null default 'description',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.service_categories enable row level security;

drop policy if exists "Public can read active categories" on public.service_categories;
create policy "Public can read active categories"
  on public.service_categories for select
  using (is_active = true);
