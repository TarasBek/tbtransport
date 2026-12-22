-- Google Диск: хто підключив свій Диск. Запустити один раз: Supabase → SQL Editor → New query → вставити все → Run.
-- Ці таблиці читає лише функція google-drive; з додатка до них доступу немає.
create table if not exists public.google_drive (
  user_id uuid primary key references auth.users(id) on delete cascade,
  refresh_token text not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.google_drive_states (
  state text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.google_drive enable row level security;
alter table public.google_drive_states enable row level security;
revoke all on public.google_drive, public.google_drive_states from anon, authenticated;
grant select, insert, update, delete on public.google_drive, public.google_drive_states to service_role;
