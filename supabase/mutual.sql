-- «Свої на трасі»: взаємно. Місце друзів бачить лише той, хто ділиться своїм (оновлював його за останню добу).
-- Запустити один раз після convoy.sql: Supabase → SQL Editor → New query → вставити все → Run. Можна повторно.
create or replace function public.tb_shares() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from tb_locations where user_id = auth.uid() and updated_at > now() - interval '24 hours')
$$;
revoke all on function public.tb_shares() from public, anon;
grant execute on function public.tb_shares() to authenticated;
drop policy if exists "loc read mates" on public.tb_locations;
create policy "loc read mates" on public.tb_locations for select to authenticated
  using (user_id = auth.uid() or (public.tb_is_mate(user_id) and public.tb_shares()));

-- власник може видалити свою групу (разом зі списком учасників)
drop policy if exists "groups owner delete" on public.tb_groups;
create policy "groups owner delete" on public.tb_groups for delete to authenticated using (owner = auth.uid());

-- власник прибирає людину з групи; заблокований більше не зайде, а код групи міняється (щоб не зайшов з іншого акаунта)
create table if not exists public.tb_bans (
  group_id uuid not null references public.tb_groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text,
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
alter table public.tb_bans enable row level security;
revoke all on public.tb_bans from anon, authenticated;
grant select, delete on public.tb_bans to authenticated;
drop policy if exists "bans owner read" on public.tb_bans;
create policy "bans owner read" on public.tb_bans for select to authenticated using (exists (select 1 from public.tb_groups g where g.id = group_id and g.owner = auth.uid()));
drop policy if exists "bans owner lift" on public.tb_bans;
create policy "bans owner lift" on public.tb_bans for delete to authenticated using (exists (select 1 from public.tb_groups g where g.id = group_id and g.owner = auth.uid()));

create or replace function public.tb_kick(p_group uuid, p_user uuid, p_ban boolean default false) returns boolean
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if p_user = auth.uid() or not exists (select 1 from tb_groups where id = p_group and owner = auth.uid()) then raise exception 'not the owner'; end if;
  if p_ban then
    insert into tb_bans (group_id, user_id, name) select group_id, user_id, name from tb_group_members where group_id = p_group and user_id = p_user on conflict do nothing;
    loop
      c := upper(translate(substr(md5(random()::text || clock_timestamp()::text), 1, 6), '01', 'xy'));
      exit when not exists (select 1 from tb_groups where code = c);
    end loop;
    update tb_groups set code = c where id = p_group;
  end if;
  delete from tb_group_members where group_id = p_group and user_id = p_user;
  return found;
end $$;
revoke all on function public.tb_kick(uuid, uuid, boolean) from public, anon;
grant execute on function public.tb_kick(uuid, uuid, boolean) to authenticated;

-- заблокований отримує те саме, що й при неправильному коді
create or replace function public.tb_join_group(p_code text, p_me text) returns json
language plpgsql security definer set search_path = public as $$
declare g tb_groups;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into g from tb_groups where code = upper(trim(p_code));
  if not found or exists (select 1 from tb_bans where group_id = g.id and user_id = auth.uid()) then return null; end if;
  insert into tb_group_members (group_id, user_id, name) values (g.id, auth.uid(), left(p_me, 40))
    on conflict (group_id, user_id) do update set name = excluded.name;
  return json_build_object('id', g.id, 'name', g.name);
end $$;

-- учасник може міняти лише своє ім'я, а не групу (інакше так можна було б повернутися в обхід блокування)
revoke insert, update on public.tb_group_members from anon, authenticated;
grant update (name) on public.tb_group_members to authenticated;
