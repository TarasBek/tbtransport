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

-- 2) Status page for logists: anyone with the link can read it, only the owner can change it.
create table if not exists public.status (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.status enable row level security;
drop policy if exists "status public read" on public.status;
create policy "status public read" on public.status for select to anon, authenticated using (true);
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
