-- «Свої на трасі» у фоні: сповіщення, коли друг поруч, і позначка «в дорозі / стоїть».
-- Запустити один раз ПІСЛЯ convoy.sql: Supabase → SQL Editor → New query → вставити все → Run. Можна запускати повторно.

-- ключ телефона: вміє лише одне – надіслати місце свого власника. Зберігається тільки відбиток (sha256), не сам ключ
create table if not exists public.tb_devices (
  key_hash text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.tb_devices enable row level security;
drop policy if exists "own devices" on public.tb_devices;
create policy "own devices" on public.tb_devices for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.tb_devices from anon;
grant select, insert, delete on public.tb_devices to authenticated;

-- хто зараз біля кого: щоб сповіщати один раз при наближенні, а не кожні 5 хвилин
create table if not exists public.tb_near (
  user_id uuid not null references auth.users on delete cascade,
  mate_id uuid not null references auth.users on delete cascade,
  inside boolean not null default false,
  alerted_at timestamptz,
  primary key (user_id, mate_id)
);
alter table public.tb_near enable row level security;
revoke all on public.tb_near from anon, authenticated;

-- «в дорозі / стоїть»: точка, від якої рахуємо рух, і відколи людина на місці (зсув до 300 м – ще стоїть)
alter table public.tb_locations add column if not exists still_lat double precision;
alter table public.tb_locations add column if not exists still_lng double precision;
alter table public.tb_locations add column if not exists still_since timestamptz;
-- зелена точка «стою, заїжджай»: до якого часу; гасне сама, коли людина поїхала
alter table public.tb_locations add column if not exists open_until timestamptz;
create or replace function public.tb_km(a_lat double precision, a_lng double precision, b_lat double precision, b_lng double precision) returns double precision
language sql immutable set search_path = public as $$
  select 12742 * asin(least(1, sqrt(power(sin(radians(b_lat - a_lat) / 2), 2) + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lng - a_lng) / 2), 2))))
$$;
create or replace function public.tb_loc_motion() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' or old.still_lat is null then
    new.still_lat := new.lat; new.still_lng := new.lng; new.still_since := null; -- ще невідомо
  elsif tb_km(old.still_lat, old.still_lng, new.lat, new.lng) > 0.3 then
    new.still_lat := new.lat; new.still_lng := new.lng; new.still_since := new.updated_at; -- їде
    if new.open_until is not distinct from old.open_until then new.open_until := null; end if;
  else
    new.still_lat := old.still_lat; new.still_lng := old.still_lng; new.still_since := coalesce(old.still_since, old.updated_at); -- стоїть
  end if;
  return new;
end $$;
drop trigger if exists tb_loc_motion on public.tb_locations;
create trigger tb_loc_motion before insert or update on public.tb_locations for each row execute function public.tb_loc_motion();
grant execute on function public.tb_km(double precision, double precision, double precision, double precision) to authenticated;

-- УВАГА: новіша версія tb_ping (з вантажами) – у market.sql; після цього файлу запусти і його
create or replace function public.tb_ping(p_key text, p_lat double precision, p_lng double precision, p_speed real default null, p_heading real default null, p_acc real default null, p_km real default 20)
returns json language plpgsql security definer set search_path = public as $$
declare u uuid; m record; st tb_near; res jsonb := '[]'::jsonb; r real := least(greatest(coalesce(p_km, 20), 1), 200); -- за скільки км сповіщати
begin
  select user_id into u from tb_devices where key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex');
  if u is null then return json_build_object('gone', true); end if;
  if not exists (select 1 from tb_group_members where user_id = u) then
    delete from tb_locations where user_id = u;
    return json_build_object('gone', true);
  end if;
  if p_lat is null or p_lng is null or not (p_lat between -90 and 90) or not (p_lng between -180 and 180) then raise exception 'bad position'; end if;
  insert into tb_locations as l (user_id, name, lat, lng, speed, heading, acc, updated_at)
    values (u, (select name from tb_group_members where user_id = u order by joined_at desc limit 1), p_lat, p_lng, p_speed, p_heading, p_acc, now())
    on conflict (user_id) do update set name = coalesce(excluded.name, l.name), lat = excluded.lat, lng = excluded.lng, speed = excluded.speed, heading = excluded.heading, acc = excluded.acc, updated_at = now();
  for m in
    select l.user_id as id, coalesce(max(b.name), l.name, '?') as name,
           tb_km(p_lat, p_lng, l.lat, l.lng) as km
    from tb_group_members a join tb_group_members b on b.group_id = a.group_id and b.user_id <> u join tb_locations l on l.user_id = b.user_id
    where a.user_id = u and l.updated_at > now() - interval '60 minutes'
    group by l.user_id, l.name, l.lat, l.lng
  loop
    select * into st from tb_near where user_id = u and mate_id = m.id;
    if m.km <= r then
      if not coalesce(st.inside, false) then
        if st.alerted_at is null or st.alerted_at < now() - interval '3 hours' then
          res := res || jsonb_build_object('id', m.id, 'name', m.name, 'km', round(m.km::numeric, 1));
          insert into tb_near values (u, m.id, true, now()) on conflict (user_id, mate_id) do update set inside = true, alerted_at = now();
        else
          update tb_near set inside = true where user_id = u and mate_id = m.id;
        end if;
      end if;
    elsif m.km > r * 1.25 and coalesce(st.inside, false) then -- трохи далі, ніж межа: щоб на межі не сповіщало туди-сюди
      update tb_near set inside = false where user_id = u and mate_id = m.id;
    end if;
  end loop;
  return json_build_object('near', res);
end $$;
revoke all on function public.tb_ping(text, double precision, double precision, real, real, real, real) from public;
grant execute on function public.tb_ping(text, double precision, double precision, real, real, real, real) to anon, authenticated;
