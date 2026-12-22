-- «Свої на трасі» у фоні: сповіщення, коли друг поруч (до 20 км).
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

create or replace function public.tb_ping(p_key text, p_lat double precision, p_lng double precision, p_speed real default null, p_heading real default null, p_acc real default null)
returns json language plpgsql security definer set search_path = public as $$
declare u uuid; m record; st tb_near; res jsonb := '[]'::jsonb;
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
           12742 * asin(least(1, sqrt(power(sin(radians(l.lat - p_lat) / 2), 2) + cos(radians(p_lat)) * cos(radians(l.lat)) * power(sin(radians(l.lng - p_lng) / 2), 2)))) as km
    from tb_group_members a join tb_group_members b on b.group_id = a.group_id and b.user_id <> u join tb_locations l on l.user_id = b.user_id
    where a.user_id = u and l.updated_at > now() - interval '45 minutes'
    group by l.user_id, l.name, l.lat, l.lng
  loop
    select * into st from tb_near where user_id = u and mate_id = m.id;
    if m.km <= 20 then
      if not coalesce(st.inside, false) then
        if st.alerted_at is null or st.alerted_at < now() - interval '3 hours' then
          res := res || jsonb_build_object('id', m.id, 'name', m.name, 'km', round(m.km::numeric, 1));
          insert into tb_near values (u, m.id, true, now()) on conflict (user_id, mate_id) do update set inside = true, alerted_at = now();
        else
          update tb_near set inside = true where user_id = u and mate_id = m.id;
        end if;
      end if;
    elsif m.km > 25 and coalesce(st.inside, false) then -- трохи далі, ніж 20: щоб на межі не сповіщало туди-сюди
      update tb_near set inside = false where user_id = u and mate_id = m.id;
    end if;
  end loop;
  return json_build_object('near', res);
end $$;
revoke all on function public.tb_ping(text, double precision, double precision, real, real, real) from public;
grant execute on function public.tb_ping(text, double precision, double precision, real, real, real) to anon, authenticated;
