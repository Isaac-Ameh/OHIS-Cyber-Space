-- ============================================================================
-- OHIS Cyber Space — Proposal Alignment Migration (Sections 4–11)
-- Safe to run multiple times (idempotent). Run in Supabase SQL Editor.
-- Adds:
--   1. Extended service pricing rules (per-page rate, complexity tier surcharge,
--      approval requirement, deposit policy, and revision limits/conditions).
--   2. Order lifecycle feedback fields (action required by customer/admin,
--      missing-info note, decline reason, page count, complexity tier, revisions).
--   3. Payment provider tracking (Paystack reference & full/deposit/balance type).
-- ============================================================================

-- 1. Service pricing & revision rules
alter table public.services
  add column if not exists per_page_price integer not null default 0 check (per_page_price >= 0),
  add column if not exists complex_surcharge integer not null default 0 check (complex_surcharge >= 0),
  add column if not exists approval_required boolean not null default false,
  add column if not exists allow_deposit boolean not null default false,
  add column if not exists deposit_percent integer not null default 50 check (deposit_percent between 10 and 90),
  add column if not exists included_revisions integer not null default 2 check (included_revisions between 0 and 10),
  add column if not exists revision_policy text not null default 'Includes up to 2 rounds of adjustments based on your original brief.';

-- Seed sensible defaults on core services (only where still at default 0)
update public.services
set
  per_page_price = 150,
  complex_surcharge = 2500,
  approval_required = true,
  included_revisions = 2,
  revision_policy = 'Includes 2 rounds of formatting & citation adjustments within 5 days of draft delivery.'
where id = 'srv-project-compilation' and per_page_price = 0;

update public.services
set
  complex_surcharge = 2000,
  included_revisions = 2,
  revision_policy = 'Includes 2 rounds of CV/cover letter refinements within 7 days of delivery.'
where id = 'srv-cv' and complex_surcharge = 0;

update public.services
set
  complex_surcharge = 5000,
  allow_deposit = true,
  deposit_percent = 50,
  approval_required = true,
  included_revisions = 2,
  revision_policy = 'Includes 2 rounds of script/chart refinements aligned to your submitted dataset.'
where id = 'srv-python-data' and complex_surcharge = 0;

update public.services
set
  complex_surcharge = 15000,
  allow_deposit = true,
  deposit_percent = 50,
  approval_required = true,
  included_revisions = 3,
  revision_policy = 'Includes 3 rounds of design & copy revisions prior to final launch handover.'
where id = 'srv-web-landing' and complex_surcharge = 0;

-- 2. Order lifecycle & customer feedback columns
alter table public.orders
  add column if not exists page_count integer not null default 1 check (page_count between 1 and 500),
  add column if not exists complexity_tier text not null default 'Standard' check (complexity_tier in ('Standard', 'Complex')),
  add column if not exists action_required_by text not null default 'none' check (action_required_by in ('none', 'customer', 'admin')),
  add column if not exists action_required_note text,
  add column if not exists decline_reason text,
  add column if not exists revisions_used integer not null default 0 check (revisions_used >= 0),
  add column if not exists included_revisions integer not null default 2 check (included_revisions >= 0),
  add column if not exists revision_policy text,
  add column if not exists quotation_mode_snapshot text;

create index if not exists idx_orders_action_required on public.orders(action_required_by);

-- 3. Payment provider & instalment tracking
alter table public.payments
  add column if not exists provider text not null default 'manual' check (provider in ('paystack', 'manual')),
  add column if not exists paystack_reference text,
  add column if not exists payment_type text not null default 'full' check (payment_type in ('full', 'deposit', 'balance'));

create index if not exists idx_payments_order_id on public.payments(order_id);
