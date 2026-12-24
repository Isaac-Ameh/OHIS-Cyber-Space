-- 005_staff_dispatch_and_live_messaging.sql
-- Adds staff specialty tags, pre-approved staff invites by email, and order assignment dispatch.
-- Safe to run multiple times (fully idempotent).

alter table public.profiles
  add column if not exists specialties text[] not null default '{}'::text[];

create table if not exists public.staff_invites (
  id text primary key,
  email text not null unique,
  full_name text not null default '',
  role text not null default 'staff' check (role in ('staff', 'owner')),
  specialties text[] not null default '{}'::text[],
  invited_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_staff_invites_email
  on public.staff_invites (lower(email));

alter table public.orders
  add column if not exists assigned_to_user_id text,
  add column if not exists assigned_to_name text,
  add column if not exists assigned_at timestamptz;

create index if not exists idx_orders_assigned_to_user_id
  on public.orders (assigned_to_user_id);

create index if not exists idx_messages_thread_created
  on public.messages (thread_id, created_at asc);
