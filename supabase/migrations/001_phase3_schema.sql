-- ============================================================================
-- OHIS Cyber Space — Phase 3 Database Schema & Private Storage Setup
-- Run this script once in your Supabase SQL Editor (idempotent / safe to re-run)
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. User Profiles (synced from Clerk authentication)
create table if not exists public.profiles (
  clerk_user_id text primary key,
  email text not null unique,
  full_name text not null,
  phone text,
  avatar_url text,
  role text not null default 'customer' check (role in ('customer', 'staff', 'owner')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Service Categories, Catalogue & Add-ons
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

create table if not exists public.services (
  id text primary key,
  slug text not null unique,
  name text not null,
  short_subtitle text not null,
  category text not null,
  quote_mode text not null check (quote_mode in ('Automatic', 'Per-Page', 'Owner Quote')),
  turnaround text not null,
  turnaround_hours integer not null default 24 check (turnaround_hours > 0),
  base_price integer not null check (base_price >= 0),
  express_fee integer not null default 0 check (express_fee >= 0),
  express_label text not null default 'Express Priority Delivery',
  description text not null,
  included jsonb not null default '[]'::jsonb,
  required_docs jsonb not null default '[]'::jsonb,
  popularity integer not null default 80,
  featured boolean not null default false,
  icon_key text not null default 'description',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_addons (
  id text primary key,
  service_id text not null references public.services(id) on delete cascade,
  label text not null,
  price integer not null check (price >= 0),
  sort_order integer not null default 0
);

create index if not exists idx_service_addons_service_id on public.service_addons(service_id);

-- 3. Orders & 10-Stage Timeline
create table if not exists public.orders (
  id text primary key,
  customer_id text not null references public.profiles(clerk_user_id) on delete restrict,
  customer_name text not null,
  service_id text not null references public.services(id) on delete restrict,
  service_title text not null,
  amount integer check (amount is null or amount >= 0),
  paid_amount integer not null default 0 check (paid_amount >= 0),
  stage_index integer not null default 1 check (stage_index between 1 and 10),
  status_label text not null default 'Request Received',
  expected_delivery text not null default 'Pending quote',
  paystack_ref text,
  notes text not null default '',
  speed text not null default 'Standard' check (speed in ('Standard', 'Express')),
  addons_selected jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_customer_id on public.orders(customer_id);
create index if not exists idx_orders_created_at on public.orders(created_at desc);

create table if not exists public.order_timeline_events (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  stage integer not null check (stage between 1 and 10),
  title text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_timeline_order_id on public.order_timeline_events(order_id);

-- 4. Quotations & Line Items
create table if not exists public.quotations (
  id text primary key,
  order_id text not null references public.orders(id) on delete cascade,
  customer_id text not null references public.profiles(clerk_user_id) on delete restrict,
  customer_name text not null,
  service_title text not null,
  type text not null check (type in ('Automatic', 'Owner-Reviewed')),
  amount integer not null check (amount >= 0),
  valid_days integer not null default 7,
  status text not null default 'Awaiting Approval' check (status in ('Awaiting Approval', 'Approved & Paid', 'Revision Requested')),
  created_at timestamptz not null default now()
);

create index if not exists idx_quotations_customer_id on public.quotations(customer_id);
create index if not exists idx_quotations_order_id on public.quotations(order_id);

create table if not exists public.quotation_line_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id text not null references public.quotations(id) on delete cascade,
  label text not null,
  amount integer not null,
  sort_order integer not null default 0
);

create index if not exists idx_quotation_lines_quotation_id on public.quotation_line_items(quotation_id);

-- 5. Private Order Files Vault Metadata
create table if not exists public.order_files (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  uploader_id text not null references public.profiles(clerk_user_id) on delete restrict,
  name text not null,
  storage_path text not null unique,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  size_label text not null,
  uploaded_by text not null check (uploaded_by in ('customer', 'admin')),
  kind text not null check (kind in ('input', 'deliverable')),
  created_at timestamptz not null default now()
);

create index if not exists idx_order_files_order_id on public.order_files(order_id);

-- 6. Payments & Digital Receipts (Ready for Paystack Phase 5)
create table if not exists public.payments (
  ref text primary key,
  order_id text not null references public.orders(id) on delete restrict,
  quotation_id text references public.quotations(id) on delete set null,
  customer_id text not null references public.profiles(clerk_user_id) on delete restrict,
  service_title text not null,
  method text not null check (method in ('Paystack Card', 'Bank Transfer', 'USSD')),
  amount integer not null check (amount > 0),
  status text not null default 'Confirmed' check (status in ('Pending', 'Confirmed', 'Failed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_customer_id on public.payments(customer_id);

-- 7. Order Messaging Threads, Messages & OHIS AI Escalations
create table if not exists public.message_threads (
  id text primary key,
  order_id text references public.orders(id) on delete set null,
  customer_id text not null references public.profiles(clerk_user_id) on delete restrict,
  eyebrow text not null,
  title text not null,
  subtitle text not null,
  assigned_to text not null default 'OHIS Cyber Space Specialist',
  is_ai_thread boolean not null default false,
  unread_count integer not null default 0,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_message_threads_customer_id on public.message_threads(customer_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id text not null references public.message_threads(id) on delete cascade,
  sender text not null check (sender in ('customer', 'assistant', 'specialist')),
  sender_label text not null,
  body text not null,
  attachment_name text,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_thread_id on public.messages(thread_id);

create table if not exists public.escalations (
  id uuid primary key default gen_random_uuid(),
  customer_id text references public.profiles(clerk_user_id) on delete set null,
  customer_name text not null,
  topic text not null,
  summary text not null,
  status text not null default 'Open' check (status in ('Open', 'Replied', 'Resolved')),
  thread_id text references public.message_threads(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 8. Row-Level Security (Defense-in-Depth)
-- All authenticated mutations run through the Clerk-verified Express backend using the service role key.
alter table public.profiles enable row level security;
alter table public.service_categories enable row level security;
alter table public.services enable row level security;
alter table public.service_addons enable row level security;
alter table public.orders enable row level security;
alter table public.order_timeline_events enable row level security;
alter table public.quotations enable row level security;
alter table public.quotation_line_items enable row level security;
alter table public.order_files enable row level security;
alter table public.payments enable row level security;
alter table public.message_threads enable row level security;
alter table public.messages enable row level security;
alter table public.escalations enable row level security;

-- Allow read-only public catalogue visibility if queried directly via anon key
drop policy if exists "Public can read active categories" on public.service_categories;
create policy "Public can read active categories"
  on public.service_categories for select
  using (is_active = true);

drop policy if exists "Public can read active services" on public.services;
create policy "Public can read active services"
  on public.services for select
  using (is_active = true);

drop policy if exists "Public can read service addons" on public.service_addons;
create policy "Public can read service addons"
  on public.service_addons for select
  using (true);

-- 9. Private Storage Bucket for Sensitive Order Documents & Deliverables
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'order-documents',
  'order-documents',
  false,
  26214400, -- 25 MB max per file
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/csv',
    'text/plain',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/zip',
    'application/x-zip-compressed'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = 26214400;
