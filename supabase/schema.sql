-- TB Transport: run once in Supabase → SQL Editor → New query → Run.

-- 1) Everyone's data: trips, expenses, saved routes, settings. Each person sees only their own rows.
create table if not exists public.docs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ns text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, ns, id)
);
alter table public.docs enable row level security;
drop policy if exists "own docs" on public.docs;
create policy "own docs" on public.docs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table public.docs replica identity full;

-- 2) Status page for logists: anyone with the link can read THAT ONE status (via get_status),
--    nobody can list everyone's statuses; only the owner can change it.
create table if not exists public.status (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.status enable row level security;
drop policy if exists "status public read" on public.status;
drop policy if exists "status own read" on public.status;
create policy "status own read" on public.status for select to authenticated using (user_id = auth.uid());
alter table public.status add column if not exists share_token text unique;

create or replace function public.get_status(u uuid) returns jsonb
  language sql stable security definer set search_path = public as
  $$ select state from public.status where user_id = u and share_token is null $$;

create or replace function public.get_status_by_token(t text) returns jsonb
  language sql stable security definer set search_path = public as
  $$ select state from public.status where share_token = t and t is not null and length(t) >= 20 $$;

create or replace function public.new_share_token() returns text
  language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  t := replace(gen_random_uuid()::text, '-', '') || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  update public.status set share_token = t where user_id = auth.uid();
  if not found then raise exception 'no_status'; end if;
  return t;
end $$;

revoke all on function public.get_status(uuid) from public;
revoke all on function public.get_status_by_token(text) from public;
revoke all on function public.new_share_token() from public, anon;
grant execute on function public.get_status(uuid) to anon, authenticated;
grant execute on function public.get_status_by_token(text) to anon, authenticated;
grant execute on function public.new_share_token() to authenticated;
drop policy if exists "status own write" on public.status;
create policy "status own write" on public.status for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "status own update" on public.status;
create policy "status own update" on public.status for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 3) Live updates between phones
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- 4) Files (CMR scans, photos): private folder per person
insert into storage.buckets (id, name, public) values ('assets', 'assets', false) on conflict (id) do nothing;
drop policy if exists "own files read" on storage.objects;
create policy "own files read" on storage.objects for select to authenticated using (bucket_id = 'assets' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own files write" on storage.objects;
create policy "own files write" on storage.objects for insert to authenticated with check (bucket_id = 'assets' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own files delete" on storage.objects;
create policy "own files delete" on storage.objects for delete to authenticated using (bucket_id = 'assets' and (storage.foldername(name))[1] = auth.uid()::text);

-- 5) Shared car-parts list ("garage"): you create it, your friend joins with the code, both see and add parts.
--    Safe to run again. Each person is in at most one garage.
create table if not exists public.garages (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.garage_members (
  garage_id uuid not null references public.garages(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  email text,
  joined_at timestamptz not null default now(),
  primary key (garage_id, user_id)
);
create table if not exists public.garage_parts (
  garage_id uuid not null references public.garages(id) on delete cascade,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (garage_id, id)
);
alter table public.garages enable row level security;
alter table public.garage_members enable row level security;
alter table public.garage_parts enable row level security;
create or replace function public.is_garage_member(g uuid) returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from public.garage_members where garage_id = g and user_id = auth.uid()) $$;
drop policy if exists "garage read" on public.garages;
create policy "garage read" on public.garages for select to authenticated using (public.is_garage_member(id));
drop policy if exists "members read" on public.garage_members;
create policy "members read" on public.garage_members for select to authenticated using (public.is_garage_member(garage_id));
drop policy if exists "members leave" on public.garage_members;
create policy "members leave" on public.garage_members for delete to authenticated using (user_id = auth.uid());
drop policy if exists "parts members" on public.garage_parts;
create policy "parts members" on public.garage_parts for all to authenticated
  using (public.is_garage_member(garage_id)) with check (public.is_garage_member(garage_id));
create or replace function public.create_garage() returns json
  language plpgsql security definer set search_path = public as $$
declare g public.garages; c text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select gg.* into g from public.garages gg join public.garage_members m on m.garage_id = gg.id where m.user_id = auth.uid() limit 1;
  if found then return json_build_object('id', g.id, 'code', g.code); end if;
  loop
    c := '';
    for i in 1..6 loop c := c || substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1); end loop;
    exit when not exists (select 1 from public.garages where code = c);
  end loop;
  insert into public.garages (code, created_by) values (c, auth.uid()) returning * into g;
  insert into public.garage_members (garage_id, user_id, email) values (g.id, auth.uid(), (select email from auth.users where id = auth.uid()));
  return json_build_object('id', g.id, 'code', g.code);
end $$;
create or replace function public.join_garage(c text) returns json
  language plpgsql security definer set search_path = public as $$
declare g public.garages;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into g from public.garages where code = upper(trim(c));
  if not found then raise exception 'garage_not_found'; end if;
  delete from public.garage_members where user_id = auth.uid() and garage_id <> g.id;
  insert into public.garage_members (garage_id, user_id, email) values (g.id, auth.uid(), (select email from auth.users where id = auth.uid()))
    on conflict (garage_id, user_id) do nothing;
  return json_build_object('id', g.id, 'code', g.code);
end $$;
revoke all on function public.create_garage() from public, anon;
revoke all on function public.join_garage(text) from public, anon;
grant execute on function public.create_garage() to authenticated;
grant execute on function public.join_garage(text) to authenticated;
-- table rights for signed-in users (row rules above still decide which rows)
grant select, delete on public.garage_members to authenticated;
grant select on public.garages to authenticated;
grant select, insert, update, delete on public.garage_parts to authenticated;
grant execute on function public.is_garage_member(uuid) to authenticated;
