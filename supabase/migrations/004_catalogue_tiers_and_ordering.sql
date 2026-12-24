-- ============================================================================
-- OHIS Cyber Space — Catalogue Tiers & Category Ordering Migration
-- Safe to run multiple times (idempotent). Run in Supabase SQL Editor.
-- Adds:
--   1. pricing_tiers jsonb column on public.services for multi-tier packages
--      (e.g. Basic, Standard, Pro) alongside base price, per-page, express & add-ons.
--   2. Sort-order index on public.service_categories for fast custom ordering.
-- ============================================================================

alter table public.services
  add column if not exists pricing_tiers jsonb not null default '[]'::jsonb;

create index if not exists idx_service_categories_sort_order
  on public.service_categories (sort_order asc, created_at asc);

create index if not exists idx_services_category
  on public.services (category);
