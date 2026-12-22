-- «Свої на трасі»: хтось зайшов, вийшов або його прибрали – список в усіх учасників оновлюється одразу.
-- Заблокований, який вводить код, бачить, що його заблоковано (і зі старим кодом, бо після блокування код міняється).
-- Запустити один раз після mutual.sql і owner.sql: Supabase → SQL Editor → New query → вставити все → Run. Можна повторно.
-- Кожна зміна складу ставить позначку на групі; про неї дізнаються лише учасники цієї групи.
alter table public.tb_groups add column if not exists changed_at timestamptz not null default now();
create or replace function public.tb_group_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update tb_groups set changed_at = clock_timestamp() where id = coalesce(new.group_id, old.group_id);
  return null;
end $$;
revoke all on function public.tb_group_touch() from public, anon, authenticated;
drop trigger if exists tb_group_touch on public.tb_group_members;
create trigger tb_group_touch after insert or delete or update of name on public.tb_group_members for each row execute function public.tb_group_touch();
do $$ begin
  alter publication supabase_realtime add table public.tb_groups;
exception when duplicate_object then null; end $$;

alter table public.tb_bans add column if not exists code text; -- код, з яким людину заблокували
create or replace function public.tb_kick(p_group uuid, p_user uuid, p_ban boolean default false) returns boolean
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if p_user = auth.uid() or not exists (select 1 from tb_groups where id = p_group and owner = auth.uid()) then raise exception 'not the owner'; end if;
  if p_ban then
    insert into tb_bans (group_id, user_id, name, code) select m.group_id, m.user_id, m.name, g.code from tb_group_members m join tb_groups g on g.id = m.group_id
      where m.group_id = p_group and m.user_id = p_user on conflict (group_id, user_id) do nothing;
    loop
      c := upper(translate(substr(md5(random()::text || clock_timestamp()::text), 1, 6), '01', 'xy'));
      exit when not exists (select 1 from tb_groups where code = c);
    end loop;
    update tb_groups set code = c where id = p_group;
  end if;
  delete from tb_group_members where group_id = p_group and user_id = p_user;
  return found;
end $$;

create or replace function public.tb_join_group(p_code text, p_me text) returns json
language plpgsql security definer set search_path = public as $$
declare g tb_groups;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into g from tb_groups where code = upper(trim(p_code));
  if exists (select 1 from tb_bans where user_id = auth.uid() and (group_id = g.id or code = upper(trim(p_code)))) then return json_build_object('banned', true); end if;
  if g.id is null then return null; end if;
  insert into tb_group_members (group_id, user_id, name) values (g.id, auth.uid(), left(p_me, 40))
    on conflict (group_id, user_id) do update set name = excluded.name;
  return json_build_object('id', g.id, 'name', g.name);
end $$;
