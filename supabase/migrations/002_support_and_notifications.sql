-- ============================================================================
-- OHIS Cyber Space — Support Contact & Admin Notifications Extension
-- Safe to run anytime (idempotent). The backend also works cleanly before
-- running this migration by storing structured contact fields safely.
-- ============================================================================

alter table public.escalations
  add column if not exists ticket_ref text,
  add column if not exists contact_email text,
  add column if not exists contact_phone text,
  add column if not exists urgency text not null default 'Normal'
    check (urgency in ('Normal', 'Urgent')),
  add column if not exists ohis_summary text,
  add column if not exists admin_read boolean not null default false;

create index if not exists idx_escalations_admin_read
  on public.escalations (admin_read, created_at desc);
