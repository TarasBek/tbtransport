-- «Заблокувати»: людина сама блокує іншу (цього вимагає Google Play). Обоє більше не бачать вантажів одне одного,
-- не можуть писати й торгуватися. Розблокувати: Кабінет → Профіль. Можна запускати повторно.
-- Після повторного запуску market.sql запустити й цей файл (тут новіші tb_loads_board і tb_free_drivers).
create table if not exists public.tb_blocks (
  by_user uuid not null references auth.users on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (by_user, user_id), check (by_user <> user_id)
);
create index if not exists tb_blocks_user on public.tb_blocks (user_id);
alter table public.tb_blocks enable row level security;
revoke all on public.tb_blocks from anon, authenticated;

-- хтось із двох заблокував іншого
create or replace function public.tb_blocked(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from tb_blocks where (by_user = a and user_id = b) or (by_user = b and user_id = a))
$$;

-- водій блокує логіста вантажу; логіст – водія, з яким говорить про цей вантаж (p_driver)
create or replace function public.tb_block(p_load uuid, p_driver uuid default null) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l tb_loads; o uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into l from tb_loads where id = p_load;
  if not found then raise exception 'gone'; end if;
  if l.logist_id = me then
    if p_driver in (l.driver_id, l.target_id, l.crew_id) or exists (select 1 from tb_bids where load_id = l.id and driver_id = p_driver) then o := p_driver; end if;
  elsif me in (l.driver_id, l.target_id, l.crew_id) or (l.status = 'open' and l.target_id is null) or exists (select 1 from tb_bids where load_id = l.id and driver_id = me) then o := l.logist_id;
  end if;
  if o is null or o = me then raise exception 'gone'; end if;
  -- домовлений рейс спершу треба закінчити або скасувати
  if exists (select 1 from tb_loads x where x.status in ('taken', 'onway', 'loaded')
      and ((x.logist_id = o and me in (x.driver_id, x.crew_id)) or (x.logist_id = me and o in (x.driver_id, x.crew_id)))) then raise exception 'running_load'; end if;
  insert into tb_blocks (by_user, user_id) values (me, o) on conflict do nothing;
  delete from tb_partners where (logist_id = me and driver_id = o) or (logist_id = o and driver_id = me);
  delete from tb_bids b using tb_loads x where x.id = b.load_id and x.status = 'open' and ((x.logist_id = me and b.driver_id = o) or (x.logist_id = o and b.driver_id = me));
  update tb_loads set status = 'declined', updated_at = now() where status = 'open' and ((logist_id = me and target_id = o) or (logist_id = o and target_id = me));
end $$;
create or replace function public.tb_unblock(p_user uuid) returns void language sql security definer set search_path = public as $$
  delete from tb_blocks where by_user = auth.uid() and user_id = p_user
$$;
create or replace function public.tb_blocks_list() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', b.user_id, 'name', coalesce(case when p.role = 'logist' then p.company end, p.name, p.company, '?')) order by b.created_at desc), '[]')
  from tb_blocks b left join tb_people p on p.user_id = b.user_id where b.by_user = auth.uid()
$$;

-- перевірки в самих таблицях: жодна функція їх не обійде
create or replace function public.tb_block_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if tg_table_name = 'tb_loads' then
    if new.target_id is not null and tb_blocked(new.logist_id, new.target_id) then raise exception 'not_free'; end if;
  elsif tg_table_name = 'tb_partners' then
    if tb_blocked(new.logist_id, new.driver_id) then raise exception 'gone'; end if;
  else
    select logist_id into o from tb_loads where id = new.load_id;
    if tg_table_name = 'tb_load_events' then
      if new.kind in ('offer', 'alert', 'msg') and tb_blocked(o, new.user_id) then return null; end if; -- без сповіщення
    elsif tb_blocked(o, new.driver_id) then raise exception 'gone';
    elsif tg_table_name = 'tb_msgs' then
      if tb_blocked(o, new.from_user) then raise exception 'gone'; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists tb_block_guard on public.tb_loads;
create trigger tb_block_guard before insert on public.tb_loads for each row execute function public.tb_block_guard();
drop trigger if exists tb_block_guard on public.tb_partners;
create trigger tb_block_guard before insert on public.tb_partners for each row execute function public.tb_block_guard();
drop trigger if exists tb_block_guard on public.tb_bids;
create trigger tb_block_guard before insert on public.tb_bids for each row execute function public.tb_block_guard();
drop trigger if exists tb_block_guard on public.tb_msgs;
create trigger tb_block_guard before insert on public.tb_msgs for each row execute function public.tb_block_guard();
drop trigger if exists tb_block_guard on public.tb_load_events;
create trigger tb_block_guard before insert on public.tb_load_events for each row execute function public.tb_block_guard();

-- ті самі списки, що в market.sql, лише без заблокованих
create or replace function public.tb_loads_board() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform tb_role_is('driver');
  return (select coalesce(jsonb_agg(x), '[]') from (
    select l.id, l.from_label, round(l.from_lat::numeric, 1) as from_lat, round(l.from_lng::numeric, 1) as from_lng, l.to_label, round(l.to_lat::numeric, 1) as to_lat, round(l.to_lng::numeric, 1) as to_lng, l.km, l.load_date, l.load_time, l.unload_date, l.unload_time, l.info, l.weight, l.note, l.price, l.created_at,
      l.target_id is not null as direct, p.company, tb_stars(l.logist_id) as stars, tb_trust(l.logist_id) as trust, l.partners_until > now() as first,
      (select b.price from tb_bids b where b.load_id = l.id and b.driver_id = auth.uid()) as my_bid,
      (select b.declined from tb_bids b where b.load_id = l.id and b.driver_id = auth.uid()) as my_bid_no,
      (select b.counter from tb_bids b where b.load_id = l.id and b.driver_id = auth.uid() and not b.declined) as my_counter
    from tb_loads l join tb_people p on p.user_id = l.logist_id
    where l.status = 'open' and p.vat_status = 'ok' and l.load_date >= current_date - 1 and l.logist_id <> auth.uid() and not tb_blocked(l.logist_id, auth.uid()) and (l.target_id is null or l.target_id = auth.uid())
      and (l.partners_until is null or l.partners_until <= now() or exists (select 1 from tb_partners pp where pp.logist_id = l.logist_id and pp.driver_id = auth.uid()))
    order by (l.target_id is null), l.created_at desc limit 300) x);
end $$;
create or replace function public.tb_free_drivers() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform tb_role_is('logist');
  return (select coalesce(jsonb_agg(x), '[]') from (
    select f.user_id as id, coalesce(p.name, '?') as name, p.vehicle, f.lat, f.lng, f.place, f.until, f.updated_at, tb_stars(f.user_id) as stars
    from tb_free f join tb_people p on p.user_id = f.user_id and p.role = 'driver'
    where f.until > now() and f.user_id <> auth.uid() and not tb_blocked(f.user_id, auth.uid()) order by f.updated_at desc limit 500) x);
end $$;

revoke all on function public.tb_blocked(uuid, uuid), public.tb_block_guard() from public, anon, authenticated;
revoke all on function public.tb_block(uuid, uuid), public.tb_unblock(uuid), public.tb_blocks_list() from public, anon;
grant execute on function public.tb_block(uuid, uuid), public.tb_unblock(uuid), public.tb_blocks_list() to authenticated;
