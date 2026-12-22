-- «Свої на трасі»: групи друзів і їхнє місце на карті.
-- Запустити один раз: Supabase → SQL Editor → New query → вставити все → Run.
-- Зберігається лише ОСТАННЯ точка кожного (без історії переміщень).

create table if not exists public.tb_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique not null,
  owner uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.tb_group_members (
  group_id uuid not null references public.tb_groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create table if not exists public.tb_locations (
  user_id uuid primary key references auth.users on delete cascade,
  name text,
  lat double precision not null,
  lng double precision not null,
  speed real,
  heading real,
  acc real,
  updated_at timestamptz not null default now()
);
alter table public.tb_groups enable row level security;
alter table public.tb_group_members enable row level security;
alter table public.tb_locations enable row level security;

create or replace function public.tb_is_member(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from tb_group_members where group_id = g and user_id = auth.uid())
$$;
create or replace function public.tb_is_mate(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from tb_group_members a join tb_group_members b on a.group_id = b.group_id
                 where a.user_id = auth.uid() and b.user_id = u)
$$;

drop policy if exists "groups members read" on public.tb_groups;
create policy "groups members read" on public.tb_groups for select using (public.tb_is_member(id));
drop policy if exists "members read" on public.tb_group_members;
create policy "members read" on public.tb_group_members for select using (public.tb_is_member(group_id));
drop policy if exists "members leave" on public.tb_group_members;
create policy "members leave" on public.tb_group_members for delete using (user_id = auth.uid());
drop policy if exists "members rename self" on public.tb_group_members;
create policy "members rename self" on public.tb_group_members for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "loc read mates" on public.tb_locations;
create policy "loc read mates" on public.tb_locations for select using (user_id = auth.uid() or public.tb_is_mate(user_id));
drop policy if exists "loc own write" on public.tb_locations;
create policy "loc own write" on public.tb_locations for insert with check (user_id = auth.uid());
drop policy if exists "loc own update" on public.tb_locations;
create policy "loc own update" on public.tb_locations for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "loc own delete" on public.tb_locations;
create policy "loc own delete" on public.tb_locations for delete using (user_id = auth.uid());

-- створити групу: повертає {id, code}
create or replace function public.tb_create_group(p_name text, p_me text) returns json
language plpgsql security definer set search_path = public as $$
declare g uuid; c text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  loop
    c := upper(translate(substr(md5(random()::text || clock_timestamp()::text), 1, 6), '01', 'xy'));
    exit when length(c) = 6 and not exists (select 1 from tb_groups where code = c);
  end loop;
  insert into tb_groups (name, code, owner) values (left(coalesce(nullif(trim(p_name), ''), 'Наші'), 40), c, auth.uid()) returning id into g;
  insert into tb_group_members (group_id, user_id, name) values (g, auth.uid(), left(p_me, 40));
  return json_build_object('id', g, 'code', c);
end $$;

-- приєднатися за кодом: повертає {id, name} або null
create or replace function public.tb_join_group(p_code text, p_me text) returns json
language plpgsql security definer set search_path = public as $$
declare g tb_groups;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into g from tb_groups where code = upper(trim(p_code));
  if not found then return null; end if;
  insert into tb_group_members (group_id, user_id, name) values (g.id, auth.uid(), left(p_me, 40))
    on conflict (group_id, user_id) do update set name = excluded.name;
  return json_build_object('id', g.id, 'name', g.name);
end $$;

grant select, insert, update, delete on public.tb_groups, public.tb_group_members, public.tb_locations to authenticated;
grant execute on function public.tb_is_member(uuid), public.tb_is_mate(uuid), public.tb_create_group(text, text), public.tb_join_group(text, text) to authenticated;
