-- TB Transport – ideas from users (run once in Supabase → SQL Editor → New query → Run).
-- Everyone signed in can send an idea; only the app owner (table app_admins) can read, mark and delete them.
-- BEFORE RUNNING: in the last line put the e-mail you sign in to TB Transport with.

create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  email text,
  text text not null check (length(text) between 1 and 4000),
  page text,
  app_version text,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.feedback enable row level security;
alter table public.app_admins enable row level security;

create or replace function public.is_app_admin() returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from public.app_admins where user_id = auth.uid()) $$;
revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

drop policy if exists "feedback send" on public.feedback;
create policy "feedback send" on public.feedback for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "feedback read" on public.feedback;
create policy "feedback read" on public.feedback for select to authenticated using (user_id = auth.uid() or public.is_app_admin());
drop policy if exists "feedback mark" on public.feedback;
create policy "feedback mark" on public.feedback for update to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists "feedback delete" on public.feedback;
create policy "feedback delete" on public.feedback for delete to authenticated using (public.is_app_admin());
grant select, insert, update, delete on public.feedback to authenticated;

-- you are the owner: put your TB Transport e-mail here
insert into public.app_admins (user_id)
  select id from auth.users where lower(email) = lower('ТВІЙ_EMAIL@приклад.com')
  on conflict do nothing;

-- live notice in the app when a new idea arrives
do $$ begin
  alter publication supabase_realtime add table public.feedback;
exception when duplicate_object then null; end $$;

-- the notify-feedback function reads these
grant select on public.feedback to service_role;
grant select on public.app_admins to service_role;
