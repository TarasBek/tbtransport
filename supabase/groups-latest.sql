-- «Свої на трасі»: усе нове одним файлом (owner.sql + live-group.sql + join-link.sql).
-- Запустити один раз: Supabase → SQL Editor → New query → вставити все → Run. Можна повторно, навіть якщо щось із цього вже запускалося.

-- ===== owner.sql =====
-- «Свої на трасі»: власник вийшов – власником стає той, хто в групі найдовше; вийшов останній – група видаляється.
-- Запустити один раз після mutual.sql: Supabase → SQL Editor → New query → вставити все → Run. Можна повторно.

-- якщо акаунт власника видалять, група не зникає разом із ним
alter table public.tb_groups alter column owner drop not null;
alter table public.tb_groups drop constraint if exists tb_groups_owner_fkey;
alter table public.tb_groups add constraint tb_groups_owner_fkey foreign key (owner) references auth.users(id) on delete set null;

create or replace function public.tb_member_left() returns trigger
language plpgsql security definer set search_path = public as $$
declare g tb_groups; n uuid;
begin
  select * into g from tb_groups where id = old.group_id for update; -- двоє виходять одночасно: по черзі
  if not found then return null; end if; -- видаляють саму групу
  select user_id into n from tb_group_members where group_id = g.id order by joined_at, user_id limit 1;
  if n is null then delete from tb_groups where id = g.id;
  elsif g.owner is null or g.owner = old.user_id then update tb_groups set owner = n where id = g.id;
  end if;
  return null;
end $$;
revoke all on function public.tb_member_left() from public, anon, authenticated;
drop trigger if exists tb_member_left on public.tb_group_members;
create trigger tb_member_left after delete on public.tb_group_members for each row execute function public.tb_member_left();

-- групи, з яких власник уже вийшов раніше, і порожні групи
delete from public.tb_groups g where not exists (select 1 from public.tb_group_members m where m.group_id = g.id);
update public.tb_groups g set owner = (select m.user_id from public.tb_group_members m where m.group_id = g.id order by m.joined_at, m.user_id limit 1)
  where g.owner is null or not exists (select 1 from public.tb_group_members m where m.group_id = g.id and m.user_id = g.owner);

-- ===== live-group.sql =====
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

-- ===== join-link.sql =====
-- «Свої на трасі»: запрошення посиланням (спершу назва групи, потім «Долучитися») і кнопка WhatsApp.
-- Запустити один раз після live-group.sql: Supabase → SQL Editor → New query → вставити все → Run. Можна повторно.

-- що це за група, ще до вступу. Лише для тих, хто має код; учасників і місць не показує
create or replace function public.tb_group_peek(p_code text) returns json
language plpgsql stable security definer set search_path = public as $$
declare g tb_groups; c text := upper(trim(p_code));
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into g from tb_groups where code = c;
  if exists (select 1 from tb_bans where user_id = auth.uid() and (group_id = g.id or code = c)) then return json_build_object('banned', true); end if;
  if g.id is null then return null; end if;
  return json_build_object('id', g.id, 'name', g.name, 'member', exists (select 1 from tb_group_members where group_id = g.id and user_id = auth.uid()));
end $$;
revoke all on function public.tb_group_peek(text) from public, anon;
grant execute on function public.tb_group_peek(text) to authenticated;

-- номер WhatsApp: людина вписує його сама; бачать лише ті, хто з нею в одній групі
create table if not exists public.tb_contacts (
  user_id uuid primary key references auth.users on delete cascade,
  phone text not null check (phone ~ '^[1-9][0-9]{7,14}$')
);
alter table public.tb_contacts enable row level security;
drop policy if exists "contacts read mates" on public.tb_contacts;
create policy "contacts read mates" on public.tb_contacts for select using (user_id = auth.uid() or public.tb_is_mate(user_id));
drop policy if exists "contacts own write" on public.tb_contacts;
create policy "contacts own write" on public.tb_contacts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.tb_contacts from anon;
grant select, insert, update, delete on public.tb_contacts to authenticated;

-- перемикач «Стою / В дорозі»: людина сама вибрала «В дорозі» (діє 2 години, далі вирішує GPS)
alter table public.tb_locations add column if not exists road_until timestamptz;
