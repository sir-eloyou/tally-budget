-- Tally ward activity budgets — initial schema for the Supabase project
-- "tally-budget" (ref: fsjndrximitwoxtrbauq).
--
-- The app talks to Postgres only from Next.js server code using the secret
-- (service role) key. Every table has RLS enabled with no policies for anon
-- or authenticated, so the Data API cannot read or write these tables with a
-- publishable key.

create extension if not exists pgcrypto;

create table if not exists public.wards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  currency text not null default 'USD',
  created_at timestamptz not null default now()
);

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  ward_id uuid not null references public.wards(id) on delete cascade,
  name text not null,
  email text not null,
  role text not null check (role in ('bishopric', 'clerk', 'leader', 'member')),
  organization text check (
    organization is null
    or organization in (
      'Relief Society',
      'Elders Quorum',
      'Young Women',
      'Young Men',
      'Primary',
      'Sunday School'
    )
  ),
  password_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint users_leader_has_organization check (
    (role = 'leader' and organization is not null)
    or (role <> 'leader' and organization is null)
  )
);

create unique index if not exists users_email_lower_key
  on public.users (lower(email));

create table if not exists public.sessions (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists sessions_user_id_idx on public.sessions (user_id);

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  ward_id uuid not null references public.wards(id) on delete cascade,
  email text not null,
  role text not null check (role in ('bishopric', 'clerk', 'leader', 'member')),
  organization text,
  token_hash text not null unique,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create index if not exists invites_email_idx on public.invites (lower(email));

create table if not exists public.allocations (
  id uuid primary key default gen_random_uuid(),
  year integer not null check (year between 2000 and 2100),
  organization text not null check (
    organization in (
      'Relief Society',
      'Elders Quorum',
      'Young Women',
      'Young Men',
      'Primary',
      'Sunday School'
    )
  ),
  amount_cents bigint not null check (amount_cents > 0),
  currency text not null default 'USD',
  updated_by uuid references public.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (year, organization)
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  category text not null,
  currency text not null default 'USD',
  budget_cents bigint not null check (budget_cents > 0),
  start_date date not null,
  end_date date,
  created_by text not null default 'system',
  status text not null default 'planned'
    check (status in ('planned', 'approved', 'closed')),
  created_at timestamptz not null default now(),
  constraint activities_end_after_start check (
    end_date is null or end_date >= start_date
  )
);

create index if not exists activities_category_idx on public.activities (category);
create index if not exists activities_status_idx on public.activities (status);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  title text not null,
  amount_cents bigint not null check (amount_cents > 0),
  category text not null,
  date date not null,
  note text not null default '',
  receipt jsonb not null,
  created_by text not null default 'system',
  status text not null default 'submitted'
    check (status in ('submitted', 'verified', 'rejected', 'reimbursed')),
  reviewed_by uuid references public.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists expenses_activity_id_idx on public.expenses (activity_id);
create index if not exists expenses_status_idx on public.expenses (status);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  actor_id text not null default 'system',
  actor_name text not null default 'System',
  actor_role text not null default 'system',
  action text not null,
  entity_type text not null,
  entity_id text not null,
  summary text not null
);

create index if not exists audit_log_entity_idx
  on public.audit_log (entity_type, entity_id);

-- Lock down every table: RLS on, no anon/authenticated policies or grants.
-- Only the server-side secret key (which bypasses RLS) can use these tables.
alter table public.wards enable row level security;
alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.invites enable row level security;
alter table public.allocations enable row level security;
alter table public.activities enable row level security;
alter table public.expenses enable row level security;
alter table public.audit_log enable row level security;

revoke all on table public.wards from anon, authenticated;
revoke all on table public.users from anon, authenticated;
revoke all on table public.sessions from anon, authenticated;
revoke all on table public.invites from anon, authenticated;
revoke all on table public.allocations from anon, authenticated;
revoke all on table public.activities from anon, authenticated;
revoke all on table public.expenses from anon, authenticated;
revoke all on table public.audit_log from anon, authenticated;
