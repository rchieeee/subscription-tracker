-- Creare Mind FS-023: SubLedger Software Subscription & Renewal Tracker
-- Production PostgreSQL / Supabase Migration
-- Follows Supabase Postgres best practices: bigint identity PK, numeric(12,2),
-- explicit CHECK constraints, indexed renewal queries, SECURITY INVOKER trigger,
-- and strict RLS locking out direct anon/authenticated PostgREST access.

create table if not exists public.subscriptions (
  id bigint generated always as identity primary key,
  name text not null check (char_length(trim(name)) between 2 and 100),
  vendor text not null check (char_length(trim(vendor)) between 2 and 100),
  category text not null check (category in ('Engineering', 'Design', 'Infrastructure', 'Productivity', 'Security', 'Analytics', 'Operations')),
  billing_cycle text not null check (billing_cycle in ('monthly', 'quarterly', 'annual')),
  cost numeric(12, 2) not null check (cost >= 0 and cost <= 1000000),
  currency text not null default 'USD' check (currency in ('USD', 'EUR', 'GBP', 'INR')),
  seats integer not null check (seats >= 1 and seats <= 10000),
  renewal_date date not null,
  status text not null default 'active' check (status in ('active', 'trial', 'paused', 'cancelled')),
  auto_renew boolean not null default true,
  department text not null check (char_length(trim(department)) between 2 and 60),
  owner_name text not null check (char_length(trim(owner_name)) between 2 and 80),
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subscriptions_renewal_date
  on public.subscriptions (renewal_date);

create index if not exists idx_subscriptions_status_renewal
  on public.subscriptions (status, renewal_date);

create index if not exists idx_subscriptions_category
  on public.subscriptions (category);

create table if not exists public.app_meta (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row
  execute function public.set_updated_at();

-- Enable RLS and block direct client-side anon/authenticated PostgREST queries.
-- All reads/writes pass through the validated & RBAC-checked Next.js API server.
alter table public.subscriptions enable row level security;
alter table public.app_meta enable row level security;

revoke all on table public.subscriptions from anon, authenticated;
revoke all on table public.app_meta from anon, authenticated;
