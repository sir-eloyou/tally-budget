alter table public.users
  add column if not exists reset_token_hash text,
  add column if not exists reset_expires_at timestamptz;

create index if not exists users_reset_token_hash_idx on public.users (reset_token_hash);
