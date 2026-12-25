-- Вантажі: логісти викладають вантажі, водії беруть їх або пропонують свою ціну.
-- Запустити один раз: Supabase → SQL Editor → New query → вставити все → Run. Можна повторно.
-- Спершу має бути запущений feedback.sql (таблиця app_admins: хто власник додатка).
-- Поки цього не зроблено, у додатку нічого не змінюється. Таблиці закриті, усе йде через функції нижче.

create table if not exists public.tb_people (
  user_id uuid primary key references auth.users on delete cascade,
  role text not null default 'driver' check (role in ('driver', 'logist')),
  name text, company text, phone text, vehicle text,
  updated_at timestamptz not null default now()
);
-- перевірка фірми логіста: null = ще не подав; pending = питаємо базу ЄС (VIES); review = вирішує власник додатка; ok / no / blocked
alter table public.tb_people add column if not exists vat text;
alter table public.tb_people add column if not exists vat_status text check (vat_status in ('pending', 'review', 'ok', 'no', 'blocked'));
alter table public.tb_people add column if not exists vat_note text;
alter table public.tb_people add column if not exists vat_address text;
alter table public.tb_people add column if not exists vat_at timestamptz;
alter table public.tb_people add column if not exists vat_tries integer not null default 0;
create unique index if not exists tb_people_vat on public.tb_people (vat) where vat_status in ('ok', 'blocked'); -- один UID – один логіст
-- водій «я вільний»: лише приблизне місце (сітка 0,1°, це близько 10 км), гасне само
create table if not exists public.tb_free (
  user_id uuid primary key references auth.users on delete cascade,
  lat double precision not null, lng double precision not null,
  place text, until timestamptz not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.tb_loads (
  id uuid primary key default gen_random_uuid(),
  logist_id uuid not null references auth.users on delete cascade,
  target_id uuid references auth.users on delete cascade, -- кому особисто; порожньо = на дошку для всіх
  driver_id uuid references auth.users on delete set null,
  status text not null default 'open' check (status in ('open', 'taken', 'onway', 'loaded', 'delivered', 'declined', 'cancelled')),
  from_label text not null, from_lat double precision not null, from_lng double precision not null,
  to_label text not null, to_lat double precision not null, to_lng double precision not null,
  from_addr text, to_addr text, -- точна адреса: бачить лише водій, який узяв вантаж
  km integer, load_date date not null, load_time text, weight integer, note text,
  price numeric(10, 2) check (price > 0 and price < 1000000), -- порожньо = водії пропонують свою
  agreed numeric(10, 2),
  pos_lat double precision, pos_lng double precision, pos_at timestamptz, -- точне місце, лише поки вантаж у роботі
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tb_loads add column if not exists unload_date date;
alter table public.tb_loads add column if not exists unload_time text;
alter table public.tb_loads add column if not exists info jsonb not null default '{}'; -- що везти, кількість, розміри, кузов, вимоги, оплата: видно на дошці
alter table public.tb_loads add column if not exists priv text; -- референс, контакт на складі: бачить лише водій, який узяв вантаж
create index if not exists tb_loads_open on public.tb_loads (load_date) where status = 'open';
create index if not exists tb_loads_logist on public.tb_loads (logist_id);
create index if not exists tb_loads_driver on public.tb_loads (driver_id);
create table if not exists public.tb_bids (
  load_id uuid not null references public.tb_loads on delete cascade,
  driver_id uuid not null references auth.users on delete cascade,
  price numeric(10, 2) not null check (price > 0 and price < 1000000),
  created_at timestamptz not null default now(),
  primary key (load_id, driver_id)
);
alter table public.tb_bids add column if not exists declined boolean not null default false; -- логіст відхилив; водій може запропонувати іншу ціну
create table if not exists public.tb_ratings (
  load_id uuid not null references public.tb_loads on delete cascade,
  by_user uuid not null references auth.users on delete cascade,
  to_user uuid not null references auth.users on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (load_id, by_user)
);
create index if not exists tb_ratings_to on public.tb_ratings (to_user);
-- що сповістити: функція notify-load надсилає push
create table if not exists public.tb_load_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  load_id uuid not null references public.tb_loads on delete cascade,
  kind text not null, sent_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.tb_load_events alter column load_id drop not null; -- події про фірму не мають вантажу
-- документи рейсу: заявка, фото CMR, рахунок, оплата; дані фірми для заявки й рахунку; довіра
alter table public.tb_people add column if not exists firm jsonb not null default '{}'; -- addr, zip, city, country, email, gisa: бачить лише той, з ким домовились
alter table public.tb_people add column if not exists ins_company text; -- CMR-страховка водія (зі слів водія)
alter table public.tb_people add column if not exists ins_until date;
alter table public.tb_people add column if not exists ins_file jsonb; -- поліс CMR: файл на Google Диску водія, відкритий за посиланням ({url, type, name})
alter table public.tb_people add column if not exists cancels integer not null default 0; -- скасував уже домовлений вантаж
alter table public.tb_people add column if not exists terms_at timestamptz; -- погодився з умовами біржі
alter table public.tb_loads add column if not exists order_ok_at timestamptz; -- водій підтвердив заявку
alter table public.tb_loads add column if not exists pod jsonb; -- фото підписаного CMR: посилання з Google Диска водія
alter table public.tb_loads add column if not exists pod_at timestamptz;
alter table public.tb_loads add column if not exists inv jsonb; -- рахунок водія: no, date, due, net, vat, total
alter table public.tb_loads add column if not exists paid_at timestamptz; -- водій позначив, що гроші прийшли
alter table public.tb_loads add column if not exists delivered_at timestamptz;
-- логіст: свої водії, вантаж спершу їм, проміжні точки, «я оплатив», посилання для клієнта
alter table public.tb_loads add column if not exists partners_until timestamptz; -- до цього часу вантаж бачать лише свої водії логіста
alter table public.tb_loads add column if not exists stops_addr jsonb; -- точні адреси проміжних точок (лише для водія, який узяв); міста й дати – у info.stops
alter table public.tb_loads add column if not exists pay_sent_at timestamptz; -- логіст позначив, що оплатив рахунок
alter table public.tb_loads add column if not exists share_token text unique; -- посилання для клієнта логіста: track.html?t=…
alter table public.tb_bids add column if not exists counter numeric(10, 2); -- логіст відповів своєю ціною
alter table public.tb_ratings add column if not exists txt text; -- відгук словами
alter table public.tb_loads add column if not exists crew_id uuid references auth.users on delete set null; -- хто з флоту фірми водія реально їде
alter table public.tb_loads add column if not exists at_from timestamptz; -- GPS: водій на місці завантаження
alter table public.tb_loads add column if not exists at_to timestamptz; -- GPS: водій на місці розвантаження
create table if not exists public.tb_partners (
  logist_id uuid not null references auth.users on delete cascade,
  driver_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (logist_id, driver_id)
);
alter table public.tb_partners enable row level security;
revoke all on public.tb_partners from anon, authenticated;
alter table public.tb_people enable row level security;
alter table public.tb_free enable row level security;
alter table public.tb_loads enable row level security;
alter table public.tb_bids enable row level security;
alter table public.tb_ratings enable row level security;
alter table public.tb_load_events enable row level security;
revoke all on public.tb_people, public.tb_free, public.tb_loads, public.tb_bids, public.tb_ratings, public.tb_load_events from anon, authenticated;
grant select, update on public.tb_load_events to service_role;
grant select on public.tb_loads, public.tb_people, public.tb_bids, public.docs to service_role;
-- (tb_msgs: grant внизу, біля чату)
grant select, delete on public.push_tokens to service_role;

-- ---------- допоміжні (з додатка не викликаються) ----------
create or replace function public.tb_stars(u uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('avg', round(avg(stars), 1), 'n', count(*)) from tb_ratings where to_user = u
$$;
create or replace function public.tb_firm_ok(u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from tb_people where user_id = u and vat_status = 'ok') -- не дивимось на роль: власник може бути зараз водієм, а його вантажі лишаються на дошці
$$;
create or replace function public.tb_role_is(r text) returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from tb_people where user_id = auth.uid() and role = r) then raise exception 'wrong_role'; end if;
  if r = 'logist' and not tb_firm_ok(auth.uid()) then raise exception 'not_verified'; end if;
end $$;
create or replace function public.tb_ready(r text) returns void language plpgsql stable security definer set search_path = public as $$
begin
  perform tb_role_is(r);
  if not exists (select 1 from tb_people where user_id = auth.uid() and phone is not null and name is not null and (r = 'driver' or company is not null)) then raise exception 'need_profile'; end if;
end $$;
-- як логіст платить: рахунки водіїв з цієї біржі; вчасно = до строку + 3 дні
create or replace function public.tb_pay(u uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('n', count(*) filter (where paid_at is not null), 'ontime', count(*) filter (where paid_at is not null and paid_at::date <= (inv->>'due')::date + 3),
    'late', count(*) filter (where paid_at is null and (inv->>'due')::date < current_date))
  from tb_loads where logist_id = u and inv ? 'due'
$$;
-- що бачить інша сторона: фірма перевірена, CMR-страховка, скасування, оплати (для логіста)
create or replace function public.tb_trust(u uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('verified', p.vat_status = 'ok' and p.vat is not null, 'ins_until', case when p.ins_until >= current_date and p.ins_file is not null then p.ins_until end, 'cancels', p.cancels, 'done', (select count(*) from tb_loads d where d.status = 'delivered' and (d.driver_id = u or d.logist_id = u)), 'pay', case when p.role = 'logist' then tb_pay(u) end)
  from tb_people p where p.user_id = u
$$;
create or replace function public.tb_event(u uuid, l uuid, k text) returns void language sql security definer set search_path = public as $$
  insert into tb_load_events (user_id, load_id, kind) values (u, l, k)
$$;

-- ---------- профіль ----------
create or replace function public.tb_market_on() returns boolean language sql immutable as $$ select true $$;
create or replace function public.tb_me() returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(p) || jsonb_build_object('stars', tb_stars(p.user_id), 'v', 2, 'admin', is_app_admin()) from tb_people p where user_id = auth.uid()
$$;
create or replace function public.tb_me_set(p_role text, p_name text default null, p_company text default null, p_phone text default null, p_vehicle text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); was text;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_role is null or p_role not in ('driver', 'logist') then raise exception 'bad_role'; end if;
  if p_phone is not null and p_phone !~ '^[1-9][0-9]{7,14}$' then raise exception 'bad_phone'; end if;
  select role into was from tb_people where user_id = me;
  if was is not null and was <> p_role then
    if not is_app_admin() then raise exception 'role_fixed'; end if; -- роль вибирають при реєстрації; перемикатися може лише власник додатка
    delete from tb_free where user_id = me;
  end if;
  insert into tb_people as t (user_id, role, name, company, phone, vehicle)
    values (me, p_role, left(nullif(trim(p_name), ''), 60), left(nullif(trim(p_company), ''), 80), p_phone, left(nullif(trim(p_vehicle), ''), 80))
    on conflict (user_id) do update set role = excluded.role, name = coalesce(excluded.name, t.name), company = case when t.vat_status in ('ok', 'pending', 'review', 'blocked') then t.company else coalesce(excluded.company, t.company) end, -- перевірену назву не змінити
      phone = coalesce(excluded.phone, t.phone), vehicle = coalesce(excluded.vehicle, t.vehicle), updated_at = now();
  return tb_me();
end $$;

-- ---------- перевірка фірми ----------
create or replace function public.tb_firm_admins(k text) returns void language sql security definer set search_path = public as $$
  insert into tb_load_events (user_id, kind) select user_id, k from app_admins
$$;
-- заявка логіста. Є UID – його перевіряє notify-load у базі ЄС; немає UID – вирішує власник додатка
create or replace function public.tb_firm_apply(p_vat text, p_company text, p_name text, p_phone text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p tb_people; v text := nullif(upper(regexp_replace(coalesce(p_vat, ''), '[^A-Za-z0-9+*]', '', 'g')), '');
begin
  select * into p from tb_people where user_id = me for update; -- водії теж можуть підтвердити фірму
  if not found then raise exception 'wrong_role'; end if;
  if p.vat_status = 'blocked' then raise exception 'blocked'; end if;
  -- a checked firm stays as it is; only one checked without a UID may add its UID later (then it is checked again). The owner may re-check his own.
  if p.vat_status in ('ok', 'review') and not is_app_admin() and not (p.vat is null and v is not null) then raise exception 'gone'; end if;
  if v like 'GR%' then v := 'EL' || substr(v, 3); end if;
  if v is not null and v !~ '^[A-Z]{2}[A-Z0-9+*]{2,13}$' then raise exception 'bad_vat'; end if;
  if coalesce(p_phone, '') !~ '^[1-9][0-9]{7,14}$' then raise exception 'bad_phone'; end if;
  if coalesce(trim(p_company), '') = '' or coalesce(trim(p_name), '') = '' then raise exception 'need_profile'; end if;
  if p.vat_at > now() - interval '1 day' and p.vat_tries >= 5 then raise exception 'vat_tries'; end if;
  update tb_people set vat = v, company = left(trim(p_company), 80), name = left(trim(p_name), 60), phone = p_phone, vat_status = case when v is null then 'review' else 'pending' end,
    vat_note = case when v is null then 'no_vat' end, vat_address = null, vat_tries = case when p.vat_at > now() - interval '1 day' then p.vat_tries + 1 else 1 end, vat_at = now(), updated_at = now() where user_id = me;
  if v is null then perform tb_firm_admins('firm'); else insert into tb_load_events (user_id, kind) values (me, 'check'); end if;
end $$;
-- відповідь бази ЄС (викликає лише notify-load). Недійсний UID – відмова одразу; усе інше підтверджує тільки власник додатка
create or replace function public.tb_firm_result(p_user uuid, p_vat text, p_status text, p_note text, p_company text, p_address text) returns text language plpgsql security definer set search_path = public as $$
declare st text := p_status; nt text := p_note;
begin
  if st not in ('no', 'review') then raise exception 'bad_status'; end if;
  if st = 'review' and exists (select 1 from tb_people where vat = p_vat and user_id <> p_user and vat_status in ('ok', 'blocked')) then nt := 'used'; end if;
  -- водій: дійсний у базі ЄС UID підтверджується одразу; логістів і все інше вирішує власник додатка
  if st = 'review' and nt in ('vies', 'no_name') and exists (select 1 from tb_people where user_id = p_user and role = 'driver') then st := 'ok'; end if;
  update tb_people set vat_status = st, vat_note = nt, company = case when p_company is null then company else left(p_company, 80) end, vat_address = left(p_address, 300), updated_at = now()
    where user_id = p_user and vat = p_vat and vat_status = 'pending';
  if not found then return 'gone'; end if;
  if st = 'review' then perform tb_firm_admins('firm'); end if;
  if st = 'ok' then insert into tb_load_events (user_id, kind) values (p_user, 'firm_ok'); end if;
  return st;
end $$;
-- власник додатка: список фірм і рішення
create or replace function public.tb_firms() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_app_admin() then raise exception 'not_admin'; end if;
  return (select coalesce(jsonb_agg(x), '[]') from (
    select p.user_id as id, p.role, u.email, p.name, p.company, p.phone, p.firm, p.ins_company, p.ins_until, p.ins_file->>'url' as ins_url, p.vat, p.vat_status as status, p.vat_note as note, p.vat_address as address, p.vat_at as at, tb_stars(p.user_id) as stars,
      (select count(*) from tb_loads l where l.logist_id = p.user_id) as loads
    from tb_people p join auth.users u on u.id = p.user_id where p.vat_status in ('pending', 'review', 'ok', 'blocked')
    order by p.vat_status in ('pending', 'review') desc, p.vat_at desc limit 500) x);
end $$;
create or replace function public.tb_firm_decide(p_user uuid, p_ok boolean) returns void language plpgsql security definer set search_path = public as $$
declare p tb_people;
begin
  if not is_app_admin() then raise exception 'not_admin'; end if;
  select * into p from tb_people where user_id = p_user and vat_status is not null for update;
  if not found then raise exception 'gone'; end if;
  if p_ok then
    if p.vat is not null and exists (select 1 from tb_people where vat = p.vat and user_id <> p_user and vat_status in ('ok', 'blocked')) then raise exception 'vat_used'; end if;
    update tb_people set vat_status = 'ok', vat_note = case when vat_note = 'vies' then 'vies' else 'owner' end, updated_at = now() where user_id = p_user;
  elsif p.vat_status = 'ok' then
    update tb_people set vat_status = 'blocked', updated_at = now() where user_id = p_user;
    update tb_loads set status = 'cancelled', updated_at = now() where logist_id = p_user and status = 'open';
  else
    update tb_people set vat_status = 'no', vat_note = 'owner', updated_at = now() where user_id = p_user;
  end if;
  insert into tb_load_events (user_id, kind) values (p_user, case when p_ok then 'firm_ok' else 'firm_no' end);
end $$;

-- ---------- водій вільний ----------
create or replace function public.tb_free_set(p_lat double precision, p_lng double precision, p_place text, p_hours integer) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform tb_role_is('driver');
  if coalesce(p_hours, 0) <= 0 then delete from tb_free where user_id = auth.uid(); return; end if;
  if p_lat is null or p_lng is null or not (p_lat between -90 and 90) or not (p_lng between -180 and 180) then raise exception 'bad_position'; end if;
  insert into tb_free (user_id, lat, lng, place, until) values (auth.uid(), round(p_lat::numeric, 1), round(p_lng::numeric, 1), left(p_place, 60), now() + make_interval(hours => least(p_hours, 72)))
    on conflict (user_id) do update set lat = excluded.lat, lng = excluded.lng, place = excluded.place, until = excluded.until, updated_at = now();
end $$;
create or replace function public.tb_free_me() returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(f) from tb_free f where user_id = auth.uid() and until > now()
$$;
create or replace function public.tb_free_drivers() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform tb_role_is('logist');
  return (select coalesce(jsonb_agg(x), '[]') from (
    select f.user_id as id, coalesce(p.name, '?') as name, p.vehicle, f.lat, f.lng, f.place, f.until, f.updated_at, tb_stars(f.user_id) as stars
    from tb_free f join tb_people p on p.user_id = f.user_id and p.role = 'driver'
    where f.until > now() and f.user_id <> auth.uid() order by f.updated_at desc limit 500) x);
end $$;

-- ---------- вантажі ----------
create or replace function public.tb_load_post(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t uuid := nullif(p->>'target', '')::uuid; r uuid;
begin
  perform tb_ready('logist');
  if (select count(*) from tb_loads where logist_id = me and created_at > now() - interval '1 day') >= 100 then raise exception 'too_many'; end if;
  if (p->>'date')::date < current_date - 1 then raise exception 'bad_date'; end if;
  if nullif(p->>'unload_date', '') is not null and (p->>'unload_date')::date < (p->>'date')::date then raise exception 'bad_date'; end if;
  if p ? 'info' and (jsonb_typeof(p->'info') <> 'object' or length((p->'info')::text) > 4000) then raise exception 'bad_info'; end if;
  if p ? 'stops_addr' and jsonb_typeof(p->'stops_addr') = 'array' and (jsonb_array_length(p->'stops_addr') > 6 or length((p->'stops_addr')::text) > 1500) then raise exception 'bad_info'; end if;
  if coalesce(trim(p->>'from'), '') = '' or coalesce(trim(p->>'to'), '') = '' then raise exception 'bad_place'; end if;
  if t is not null then
    if not exists (select 1 from tb_free where user_id = t and until > now()) and not exists (select 1 from tb_partners where logist_id = me and driver_id = t) then raise exception 'not_free'; end if;
    if (select count(*) from tb_loads where logist_id = me and target_id = t and status in ('open', 'declined') and created_at > now() - interval '1 day') >= 5 then raise exception 'too_many'; end if;
  end if;
  insert into tb_loads (logist_id, target_id, from_label, from_lat, from_lng, to_label, to_lat, to_lng, from_addr, to_addr, km, load_date, load_time, unload_date, unload_time, info, priv, weight, note, price, stops_addr, partners_until)
    values (me, t, left(p->>'from', 120), (p->>'from_lat')::float8, (p->>'from_lng')::float8, left(p->>'to', 120), (p->>'to_lat')::float8, (p->>'to_lng')::float8,
      left(nullif(trim(p->>'from_addr'), ''), 200), left(nullif(trim(p->>'to_addr'), ''), 200), (p->>'km')::int, (p->>'date')::date, left(nullif(trim(p->>'time'), ''), 40), nullif(p->>'unload_date', '')::date, left(nullif(trim(p->>'unload_time'), ''), 40), coalesce(p->'info', '{}'), left(nullif(trim(p->>'priv'), ''), 400), (p->>'weight')::int, left(nullif(trim(p->>'note'), ''), 600), (p->>'price')::numeric,
      case when jsonb_typeof(p->'stops_addr') = 'array' then p->'stops_addr' end,
      case when t is null and coalesce((p->>'partners')::int, 0) between 1 and 240 and exists (select 1 from tb_partners where logist_id = me) then now() + make_interval(mins => (p->>'partners')::int) end)
    returning id into r;
  if t is not null then perform tb_event(t, r, 'offer');
  elsif coalesce((p->>'partners')::int, 0) > 0 then insert into tb_load_events (user_id, load_id, kind) select driver_id, r, 'offer' from tb_partners where logist_id = me;
  end if;
  return r;
end $$;

-- дошка: відкриті вантажі для всіх і ті, що запропоновані мені особисто. Телефону й точної адреси тут немає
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
    where l.status = 'open' and p.vat_status = 'ok' and l.load_date >= current_date - 1 and l.logist_id <> auth.uid() and (l.target_id is null or l.target_id = auth.uid())
      and (l.partners_until is null or l.partners_until <= now() or exists (select 1 from tb_partners pp where pp.logist_id = l.logist_id and pp.driver_id = auth.uid()))
    order by (l.target_id is null), l.created_at desc limit 300) x);
end $$;

-- мої: логіст бачить свої вантажі й пропозиції, водій – взяті. Телефони бачать одне в одного лише після домовленості
create or replace function public.tb_loads_mine() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  return (select coalesce(jsonb_agg(x), '[]') from (
    select l.id, l.status, l.from_label, l.from_lat, l.from_lng, l.to_label, l.to_lat, l.to_lng, l.from_addr, l.to_addr, l.km, l.load_date, l.load_time, l.unload_date, l.unload_time, l.info, l.priv, l.weight, l.note,
      case when l.crew_id = me and l.driver_id <> me then null else l.price end as price, case when l.crew_id = me and l.driver_id <> me then null else l.agreed end as agreed,
      l.crew_id = me and l.driver_id <> me as crew, l.at_from, l.at_to,
      case when l.driver_id = me and l.crew_id is not null and l.crew_id <> me then (select jsonb_build_object('id', c.user_id, 'name', c.name) from tb_people c where c.user_id = l.crew_id) end as crew_of,
      l.order_ok_at, l.pod, l.pod_at, case when l.crew_id = me and l.driver_id <> me then null else l.inv end as inv, l.paid_at, l.delivered_at, l.pay_sent_at, l.partners_until, l.stops_addr,
      case when l.logist_id = me then l.share_token end as share_token,
      case when l.logist_id = me then exists (select 1 from tb_partners pp where pp.logist_id = me and pp.driver_id = coalesce(l.driver_id, l.target_id)) end as partner,
      l.created_at, l.updated_at, l.target_id is not null as direct, l.logist_id = me as own,
      case when l.logist_id = me then l.pos_lat end as pos_lat, case when l.logist_id = me then l.pos_lng end as pos_lng, case when l.logist_id = me then l.pos_at end as pos_at,
      (select jsonb_build_object('id', case when l.logist_id = me then o.user_id end, 'name', o.name, 'company', o.company, 'vehicle', o.vehicle, 'stars', tb_stars(o.user_id), 'trust', tb_trust(o.user_id),
          'vat', case when o.user_id = l.logist_id or (l.driver_id is not null and l.status in ('taken', 'onway', 'loaded', 'delivered')) then o.vat end,
          'phone', case when l.driver_id is not null and l.status in ('taken', 'onway', 'loaded', 'delivered') then o.phone end,
          'firm', case when l.driver_id is not null and l.status in ('taken', 'onway', 'loaded', 'delivered') then o.firm || jsonb_build_object('vies', o.vat_address, 'ins', o.ins_file->>'url', 'ins_company', o.ins_company) end)
        from tb_people o where o.user_id = case when l.logist_id = me then coalesce(l.driver_id, l.target_id) else l.logist_id end) as other,
      case when l.logist_id = me and l.status = 'open' then (select coalesce(jsonb_agg(jsonb_build_object('driver', b.driver_id, 'price', b.price, 'counter', b.counter, 'name', q.name, 'vehicle', q.vehicle, 'stars', tb_stars(b.driver_id), 'trust', tb_trust(b.driver_id), 'partner', exists (select 1 from tb_partners pp where pp.logist_id = me and pp.driver_id = b.driver_id),
          'busy', exists (select 1 from tb_loads o where o.driver_id = b.driver_id and o.status in ('taken', 'onway', 'loaded')),
          'away', (select round(tb_km(f.lat, f.lng, l.from_lat, l.from_lng)) from tb_free f where f.user_id = b.driver_id and f.until > now())) order by b.price, b.created_at), '[]')
        from tb_bids b join tb_people q on q.user_id = b.driver_id where b.load_id = l.id and not b.declined) else '[]' end as bids,
      (select r.stars from tb_ratings r where r.load_id = l.id and r.by_user = me) as rated
    from tb_loads l
    where (l.logist_id = me or l.driver_id = me or l.crew_id = me) and (l.status in ('open', 'taken', 'onway', 'loaded') or l.updated_at > now() - interval '60 days')
    order by l.created_at desc limit 300) x);
end $$;

-- вантажі, де логіст вибрав іншого водія або скасував: дві доби, щоб водій не чекав марно
create or replace function public.tb_bids_lost() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]') from (select l.id, l.from_label, l.to_label, l.load_date, b.price, l.status = 'cancelled' as cancelled
    from tb_bids b join tb_loads l on l.id = b.load_id where b.driver_id = auth.uid() and l.status <> 'open' and l.driver_id is distinct from auth.uid() and l.updated_at > now() - interval '2 days' order by l.updated_at desc limit 20) x
$$;
-- «беру»: на дошці це заявка за ціною логіста, водія вибирає логіст (tb_bid_accept); вантаж, запропонований особисто, одразу твій. p_price – ціна, яку водій бачив на екрані
create or replace function public.tb_load_take(p_id uuid, p_price numeric) returns void language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  perform tb_ready('driver');
  if exists (select 1 from tb_loads where id = p_id and status = 'open' and target_id is null and price = p_price) then perform tb_load_bid(p_id, p_price); return; end if;
  update tb_loads set status = 'taken', driver_id = auth.uid(), agreed = price, updated_at = now()
    where id = p_id and status = 'open' and price is not null and price = p_price and load_date >= current_date - 1 and logist_id <> auth.uid() and tb_firm_ok(logist_id) and target_id = auth.uid()
    returning logist_id into o;
  if o is null then raise exception 'gone'; end if;
  delete from tb_free where user_id = auth.uid();
  perform tb_event(o, p_id, 'taken');
end $$;
create or replace function public.tb_load_bid(p_id uuid, p_price numeric) returns void language plpgsql security definer set search_path = public as $$
declare o uuid; fresh boolean;
begin
  perform tb_ready('driver');
  select logist_id into o from tb_loads where id = p_id and status = 'open' and load_date >= current_date - 1 and logist_id <> auth.uid() and tb_firm_ok(logist_id) and (target_id is null or target_id = auth.uid()) for share;
  if o is null then raise exception 'gone'; end if;
  fresh := not exists (select 1 from tb_bids where load_id = p_id and driver_id = auth.uid() and not declined);
  insert into tb_bids (load_id, driver_id, price) values (p_id, auth.uid(), p_price) on conflict (load_id, driver_id) do update set price = excluded.price, declined = false, created_at = now();
  if fresh then perform tb_event(o, p_id, 'bid'); end if; -- змінив ціну – без другого сповіщення
end $$;
create or replace function public.tb_bid_drop(p_id uuid) returns void language sql security definer set search_path = public as $$
  delete from tb_bids b using tb_loads l where l.id = b.load_id and l.status = 'open' and b.load_id = p_id and b.driver_id = auth.uid()
$$;
create or replace function public.tb_load_decline(p_id uuid) returns void language sql security definer set search_path = public as $$
  update tb_loads set status = 'declined', updated_at = now() where id = p_id and status = 'open' and target_id = auth.uid()
$$;
create or replace function public.tb_bid_accept(p_id uuid, p_driver uuid, p_price numeric) returns void language plpgsql security definer set search_path = public as $$
begin
  perform tb_role_is('logist');
  update tb_loads l set status = 'taken', driver_id = b.driver_id, agreed = b.price, updated_at = now()
    from tb_bids b where l.id = p_id and l.logist_id = auth.uid() and l.status = 'open' and b.load_id = l.id and b.driver_id = p_driver and b.price = p_price and not b.declined;
  if not found then raise exception 'gone'; end if;
  delete from tb_free where user_id = p_driver;
  perform tb_event(p_driver, p_id, 'accepted');
end $$;
create or replace function public.tb_bid_decline(p_id uuid, p_driver uuid, p_price numeric) returns void language plpgsql security definer set search_path = public as $$
begin
  perform tb_role_is('logist');
  update tb_bids b set declined = true from tb_loads l where l.id = p_id and l.logist_id = auth.uid() and l.status = 'open' and b.load_id = l.id and b.driver_id = p_driver and b.price = p_price;
  if not found then raise exception 'gone'; end if;
end $$;
create or replace function public.tb_load_step(p_id uuid, p_status text) returns void language plpgsql security definer set search_path = public as $$
begin
  -- спершу водій підтверджує заявку, потім їде
  if exists (select 1 from tb_loads where id = p_id and auth.uid() in (driver_id, crew_id) and status = 'taken' and order_ok_at is null) then raise exception 'need_order'; end if;
  update tb_loads set status = p_status, updated_at = now(), delivered_at = case when p_status = 'delivered' then now() else delivered_at end,
      pos_lat = case when p_status = 'delivered' then null else pos_lat end, pos_lng = case when p_status = 'delivered' then null else pos_lng end, pos_at = case when p_status = 'delivered' then null else pos_at end
    where id = p_id and auth.uid() in (driver_id, crew_id) and (status, p_status) in (('taken', 'onway'), ('onway', 'loaded'), ('loaded', 'delivered'));
  if not found then raise exception 'gone'; end if;
end $$;
-- до завантаження можна передумати: логіст скасовує, водій повертає вантаж на дошку
create or replace function public.tb_load_cancel(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare l tb_loads; me uuid := auth.uid();
begin
  select * into l from tb_loads where id = p_id and (logist_id = me or driver_id = me) and status in ('open', 'taken', 'onway') for update;
  if not found then raise exception 'gone'; end if;
  if l.logist_id = me then
    update tb_loads set status = 'cancelled', pos_lat = null, pos_lng = null, pos_at = null, updated_at = now() where id = p_id;
    if l.driver_id is not null then perform tb_event(l.driver_id, p_id, 'cancelled'); update tb_people set cancels = cancels + 1 where user_id = me; end if;
  else
    delete from tb_bids where load_id = p_id and driver_id = me;
    update tb_loads set status = case when target_id is null then 'open' else 'declined' end, driver_id = null, agreed = null, pos_lat = null, pos_lng = null, pos_at = null, updated_at = now() where id = p_id;
    perform tb_event(l.logist_id, p_id, 'returned');
    update tb_people set cancels = cancels + 1 where user_id = me;
  end if;
end $$;
create or replace function public.tb_load_pos(p_lat double precision, p_lng double precision) returns void language sql security definer set search_path = public as $$
  update tb_loads set pos_lat = p_lat, pos_lng = p_lng, pos_at = now(),
      at_from = coalesce(at_from, case when status in ('taken', 'onway') and tb_km(p_lat, p_lng, from_lat, from_lng) < 1.5 then now() end),
      at_to = coalesce(at_to, case when status = 'loaded' and tb_km(p_lat, p_lng, to_lat, to_lng) < 1.5 then now() end)
    where auth.uid() = coalesce(crew_id, driver_id) and status in ('taken', 'onway', 'loaded') and p_lat between -90 and 90 and p_lng between -180 and 180
$$;
drop function if exists public.tb_load_rate(uuid, integer);
create or replace function public.tb_load_rate(p_id uuid, p_stars integer, p_text text default null) returns void language plpgsql security definer set search_path = public as $$
declare o uuid; me uuid := auth.uid();
begin
  select case when logist_id = me then driver_id else logist_id end into o from tb_loads where id = p_id and status = 'delivered' and (logist_id = me or driver_id = me);
  if o is null then raise exception 'gone'; end if;
  insert into tb_ratings (load_id, by_user, to_user, stars, txt) values (p_id, me, o, p_stars, left(nullif(trim(p_text), ''), 500))
    on conflict (load_id, by_user) do update set stars = excluded.stars, txt = coalesce(excluded.txt, tb_ratings.txt);
end $$;

-- ---------- дані фірми, умови, документи рейсу ----------
create or replace function public.tb_firm_set(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); f jsonb := '{}'; k text; cc text := upper(left(coalesce(p->>'country', ''), 2)); iu date; adm boolean := is_app_admin();
  v text := nullif(upper(regexp_replace(coalesce(p->>'vat', ''), '[^A-Za-z0-9+*]', '', 'g')), ''); oc text; os text; nc text; again boolean := false;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  foreach k in array array['addr', 'zip', 'city', 'email', 'gisa'] loop
    if coalesce(trim(p->>k), '') <> '' then f := f || jsonb_build_object(k, left(trim(p->>k), case when k = 'addr' then 120 else 80 end)); end if;
  end loop;
  if cc ~ '^[A-Z]{2}$' then f := f || jsonb_build_object('country', cc); end if;
  begin iu := nullif(p->>'ins_until', '')::date; exception when others then raise exception 'bad_date'; end;
  if adm and v is not null and v !~ '^[A-Z]{2}[A-Z0-9+*]{2,13}$' then raise exception 'bad_vat'; end if;
  select company, vat_status into oc, os from tb_people where user_id = me;
  if not found then raise exception 'need_profile'; end if;
  nc := left(nullif(trim(coalesce(p->>'company', '')), ''), 80);
  -- a checked firm may be renamed, but then the app owner checks it again (while the EU check runs, or when blocked, the name stays)
  if nc is null or nc = oc or (os in ('pending', 'blocked') and not adm) then nc := oc;
  elsif os in ('ok', 'review') and not adm then again := true; end if;
  update tb_people set firm = f, ins_company = left(nullif(trim(p->>'ins_company'), ''), 80), ins_until = iu, company = nc,
    vat_status = case when again then 'review' else vat_status end, vat_note = case when again then 'rename' else vat_note end,
    vat = case when adm and p ? 'vat' then v else vat end, updated_at = now()
    where user_id = me;
  if again then perform tb_firm_admins('firm'); end if;
  return tb_me();
end $$;
-- поліс CMR водія: посилання на файл з його Google Диска (порожньо = прибрати)
create or replace function public.tb_ins_file(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p is not null and coalesce(p->>'url', '') !~ '^https://drive\.google\.com/' then raise exception 'bad_file'; end if;
  update tb_people set ins_file = case when p is null then null else jsonb_build_object('url', p->>'url', 'type', left(p->>'type', 40), 'name', left(p->>'name', 120), 'at', now()) end, updated_at = now() where user_id = auth.uid();
  if not found then raise exception 'need_profile'; end if;
  return tb_me();
end $$;
create or replace function public.tb_terms_ok() returns void language sql security definer set search_path = public as $$
  update tb_people set terms_at = now() where user_id = auth.uid()
$$;
-- водій підтверджує заявку на перевезення (її PDF складає додаток з даних вантажу й обох фірм)
create or replace function public.tb_order_ok(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  update tb_loads set order_ok_at = now(), updated_at = now() where id = p_id and driver_id = auth.uid() and order_ok_at is null and status in ('taken', 'onway', 'loaded', 'delivered') returning logist_id into o;
  if o is null then raise exception 'gone'; end if;
  perform tb_event(o, p_id, 'order_ok');
end $$;
-- фото підписаного CMR (файли на Google Диску водія, відкриті за посиланням)
create or replace function public.tb_load_pod(p_id uuid, p_files jsonb) returns void language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if jsonb_typeof(p_files) <> 'array' or jsonb_array_length(p_files) > 10 or exists (select 1 from jsonb_array_elements(p_files) e where coalesce(e->>'url', '') !~ '^https://drive\.google\.com/') then raise exception 'bad_file'; end if;
  update tb_loads set pod = case when jsonb_array_length(p_files) = 0 then null else p_files end, pod_at = now(), updated_at = now() where id = p_id and auth.uid() in (driver_id, crew_id) and status in ('loaded', 'delivered') returning logist_id into o;
  if o is null then raise exception 'gone'; end if;
  if jsonb_array_length(p_files) > 0 then perform tb_event(o, p_id, 'pod'); end if;
end $$;
-- рахунок водія: номер, дата, строк, суми. PDF додаток складає сам; тут лише те, що бачить логіст і рейтинг оплат
create or replace function public.tb_load_invoice(p_id uuid, p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare o uuid; d date; du date;
begin
  begin d := (p->>'date')::date; du := (p->>'due')::date; exception when others then raise exception 'bad_date'; end;
  if du < d or coalesce(trim(p->>'no'), '') = '' or (p->>'total')::numeric <= 0 then raise exception 'bad_date'; end if;
  if p ? 'doc' and (jsonb_typeof(p->'doc') <> 'object' or length((p->'doc')::text) > 8000) then raise exception 'bad_info'; end if;
  if exists (select 1 from tb_loads where id = p_id and driver_id = auth.uid() and pod is null) then raise exception 'need_pod'; end if; -- спершу фото підписаного CMR
  -- doc: знімок рахунку (сторони, рядки, IBAN), щоб логіст бачив його в додатку таким, як його склав водій
  update tb_loads set inv = jsonb_build_object('no', left(trim(p->>'no'), 30), 'date', d, 'due', du, 'net', round((p->>'net')::numeric, 2), 'vat', round(coalesce((p->>'vat')::numeric, 0), 2), 'total', round((p->>'total')::numeric, 2))
      || case when p ? 'doc' then jsonb_build_object('doc', p->'doc') else '{}' end, updated_at = now()
    where id = p_id and driver_id = auth.uid() and status = 'delivered' returning logist_id into o;
  if o is null then raise exception 'gone'; end if;
  perform tb_event(o, p_id, 'invoice');
end $$;
create or replace function public.tb_load_paid(p_id uuid, p_paid boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  update tb_loads set paid_at = case when p_paid then now() end, updated_at = now() where id = p_id and driver_id = auth.uid() and status = 'delivered';
  if not found then raise exception 'gone'; end if;
end $$;

-- ---------- логіст: свої водії, рахунки, огляд, посилання для клієнта ----------
create or replace function public.tb_partner_set(p_driver uuid, p_on boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform tb_role_is('logist');
  if p_on then
    if not exists (select 1 from tb_people where user_id = p_driver and role = 'driver') then raise exception 'gone'; end if;
    if (select count(*) from tb_partners where logist_id = auth.uid()) >= 200 then raise exception 'too_many'; end if;
    insert into tb_partners (logist_id, driver_id) values (auth.uid(), p_driver) on conflict do nothing;
  else delete from tb_partners where logist_id = auth.uid() and driver_id = p_driver; end if;
end $$;
-- свої водії: де вільний (приблизно), чи зайнятий, скільки рейсів разом; телефон – якщо вже возив для цього логіста
create or replace function public.tb_partners_list() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  perform tb_role_is('logist');
  return (select coalesce(jsonb_agg(x order by x.free_at is null, x.n desc), '[]') from (
    select d.user_id as id, coalesce(d.name, '?') as name, d.company, d.vehicle, tb_stars(d.user_id) as stars, tb_trust(d.user_id) as trust,
      f.place, f.lat, f.lng, f.updated_at as free_at, f.until as free_until,
      exists (select 1 from tb_loads o where o.driver_id = d.user_id and o.status in ('taken', 'onway', 'loaded')) as busy,
      (select count(*) from tb_loads o where o.driver_id = d.user_id and o.logist_id = me and o.status = 'delivered') as n,
      (select max(o.load_date) from tb_loads o where o.driver_id = d.user_id and o.logist_id = me and o.status = 'delivered') as last,
      case when exists (select 1 from tb_loads o where o.driver_id = d.user_id and o.logist_id = me and o.status in ('taken', 'onway', 'loaded', 'delivered')) then d.phone end as phone
    from tb_partners pt join tb_people d on d.user_id = pt.driver_id left join tb_free f on f.user_id = d.user_id and f.until > now()
    where pt.logist_id = me) x);
end $$;
create or replace function public.tb_load_paysent(p_id uuid, p_on boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform tb_role_is('logist');
  update tb_loads set pay_sent_at = case when p_on then now() end, updated_at = now() where id = p_id and logist_id = auth.uid() and inv is not null;
  if not found then raise exception 'gone'; end if;
end $$;
-- усі рахунки водіїв за весь час (для екрана «Рахунки» й Excel)
create or replace function public.tb_logist_invoices() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform tb_role_is('logist');
  return (select coalesce(jsonb_agg(x), '[]') from (
    select l.id, l.inv, l.paid_at, l.pay_sent_at, l.from_label, l.to_label, l.load_date, l.agreed, l.km, l.created_at, d.name, d.company, d.vat
    from tb_loads l left join tb_people d on d.user_id = l.driver_id where l.logist_id = auth.uid() and l.inv is not null
    order by (l.inv->>'date') desc limit 1000) x);
end $$;
-- огляд логіста за період: рейси, оборот, €/км, водії; 12 місяців для графіка
create or replace function public.tb_logist_stats(p_from date, p_to date) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  perform tb_role_is('logist');
  return jsonb_build_object(
    'posted', (select count(*) from tb_loads where logist_id = me and created_at::date between p_from and p_to),
    'done', (select count(*) from tb_loads where logist_id = me and status = 'delivered' and delivered_at::date between p_from and p_to),
    'sum', (select coalesce(sum(agreed), 0) from tb_loads where logist_id = me and status = 'delivered' and delivered_at::date between p_from and p_to),
    'km', (select coalesce(sum(km), 0) from tb_loads where logist_id = me and status = 'delivered' and delivered_at::date between p_from and p_to and agreed is not null),
    'cancelled', (select count(*) from tb_loads where logist_id = me and status = 'cancelled' and updated_at::date between p_from and p_to),
    'open_sum', (select coalesce(sum((inv->>'total')::numeric), 0) from tb_loads where logist_id = me and inv is not null and paid_at is null),
    'late', (select count(*) from tb_loads where logist_id = me and inv is not null and paid_at is null and (inv->>'due')::date < current_date),
    'drivers', (select coalesce(jsonb_agg(y), '[]') from (select coalesce(d.company, d.name) as name, count(*) as n, sum(l.agreed) as sum from tb_loads l join tb_people d on d.user_id = l.driver_id
        where l.logist_id = me and l.status = 'delivered' and l.delivered_at::date between p_from and p_to group by 1 order by 2 desc, 3 desc limit 5) y),
    'months', (select coalesce(jsonb_agg(z order by z.m), '[]') from (select to_char(date_trunc('month', delivered_at), 'YYYY-MM') as m, count(*) as n, sum(agreed) as sum from tb_loads
        where logist_id = me and status = 'delivered' and delivered_at >= date_trunc('month', current_date) - interval '11 months' group by 1) z));
end $$;
-- посилання для клієнта логіста: без телефонів і точних адрес, місце лише поки вантаж у дорозі
create or replace function public.tb_load_share(p_id uuid) returns text language plpgsql security definer set search_path = public as $$
declare t text;
begin
  perform tb_role_is('logist');
  update tb_loads set share_token = coalesce(share_token, substr(md5(random()::text || clock_timestamp()::text || p_id::text), 1, 12) || substr(md5(random()::text), 1, 12))
    where id = p_id and logist_id = auth.uid() returning share_token into t;
  if t is null then raise exception 'gone'; end if;
  return t;
end $$;
create or replace function public.tb_track(p_t text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('status', l.status, 'from', l.from_label, 'to', l.to_label, 'from_lat', l.from_lat, 'from_lng', l.from_lng, 'to_lat', l.to_lat, 'to_lng', l.to_lng,
    'load_date', l.load_date, 'load_time', l.load_time, 'unload_date', l.unload_date, 'unload_time', l.unload_time, 'km', l.km, 'stops', l.info->'stops',
    'company', p.company, 'delivered_at', l.delivered_at, 'updated_at', l.updated_at, 'at_from', l.at_from, 'at_to', l.at_to,
    'pos', case when l.status in ('onway', 'loaded') and l.pos_at > now() - interval '12 hours' then jsonb_build_object('lat', l.pos_lat, 'lng', l.pos_lng, 'at', l.pos_at) end)
  from tb_loads l join tb_people p on p.user_id = l.logist_id where length(p_t) = 24 and l.share_token = p_t
$$;

-- ---------- хто що може викликати ----------
revoke all on function public.tb_stars(uuid), public.tb_role_is(text), public.tb_ready(text), public.tb_event(uuid, uuid, text), public.tb_firm_ok(uuid), public.tb_firm_admins(text), public.tb_firm_result(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.tb_firm_result(uuid, text, text, text, text, text) to service_role;
revoke all on function public.tb_firm_apply(text, text, text, text), public.tb_firms(), public.tb_firm_decide(uuid, boolean) from public, anon;
grant execute on function public.tb_firm_apply(text, text, text, text), public.tb_firms(), public.tb_firm_decide(uuid, boolean) to authenticated;
revoke all on function public.tb_me(), public.tb_me_set(text, text, text, text, text), public.tb_free_set(double precision, double precision, text, integer), public.tb_free_me(), public.tb_free_drivers(),
  public.tb_load_post(jsonb), public.tb_loads_board(), public.tb_loads_mine(), public.tb_bids_lost(), public.tb_load_take(uuid, numeric), public.tb_load_bid(uuid, numeric), public.tb_bid_drop(uuid), public.tb_load_decline(uuid),
  public.tb_bid_accept(uuid, uuid, numeric), public.tb_bid_decline(uuid, uuid, numeric), public.tb_load_step(uuid, text), public.tb_load_cancel(uuid), public.tb_load_pos(double precision, double precision), public.tb_load_rate(uuid, integer, text) from public, anon;
grant execute on function public.tb_me(), public.tb_me_set(text, text, text, text, text), public.tb_free_set(double precision, double precision, text, integer), public.tb_free_me(), public.tb_free_drivers(),
  public.tb_load_post(jsonb), public.tb_loads_board(), public.tb_loads_mine(), public.tb_bids_lost(), public.tb_load_take(uuid, numeric), public.tb_load_bid(uuid, numeric), public.tb_bid_drop(uuid), public.tb_load_decline(uuid),
  public.tb_bid_accept(uuid, uuid, numeric), public.tb_bid_decline(uuid, uuid, numeric), public.tb_load_step(uuid, text), public.tb_load_cancel(uuid), public.tb_load_pos(double precision, double precision), public.tb_load_rate(uuid, integer, text) to authenticated;
grant execute on function public.tb_market_on() to anon, authenticated;
revoke all on function public.tb_pay(uuid), public.tb_trust(uuid) from public, anon, authenticated;
revoke all on function public.tb_partner_set(uuid, boolean), public.tb_partners_list(), public.tb_load_paysent(uuid, boolean), public.tb_logist_invoices(), public.tb_logist_stats(date, date), public.tb_load_share(uuid) from public, anon;
grant execute on function public.tb_partner_set(uuid, boolean), public.tb_partners_list(), public.tb_load_paysent(uuid, boolean), public.tb_logist_invoices(), public.tb_logist_stats(date, date), public.tb_load_share(uuid) to authenticated;
revoke all on function public.tb_track(text) from public;
grant execute on function public.tb_track(text) to anon, authenticated;
revoke all on function public.tb_ins_file(jsonb) from public, anon;
grant execute on function public.tb_ins_file(jsonb) to authenticated;
revoke all on function public.tb_firm_set(jsonb), public.tb_terms_ok(), public.tb_order_ok(uuid), public.tb_load_pod(uuid, jsonb), public.tb_load_invoice(uuid, jsonb), public.tb_load_paid(uuid, boolean) from public, anon;
grant execute on function public.tb_firm_set(jsonb), public.tb_terms_ok(), public.tb_order_ok(uuid), public.tb_load_pod(uuid, jsonb), public.tb_load_invoice(uuid, jsonb), public.tb_load_paid(uuid, boolean) to authenticated;

-- ---------- місце водія, поки вантаж у машині, навіть коли додаток закритий ----------
-- Це tb_ping з nearby.sql, доповнена вантажами (після повторного запуску nearby.sql запустити й цей файл).
-- Ключ loads_only показує місце лише логістові цього вантажу; групи «Свої на трасі» його не бачать.
alter table public.tb_devices add column if not exists loads_only boolean not null default false;
create or replace function public.tb_ping(p_key text, p_lat double precision, p_lng double precision, p_speed real default null, p_heading real default null, p_acc real default null, p_km real default 20)
returns json language plpgsql security definer set search_path = public as $$
declare u uuid; only_load boolean; has_load boolean; m record; st tb_near; res jsonb := '[]'::jsonb; r real := least(greatest(coalesce(p_km, 20), 1), 200); -- за скільки км сповіщати
begin
  select user_id, loads_only into u, only_load from tb_devices where key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex');
  if u is null then return json_build_object('gone', true); end if;
  if p_lat is null or p_lng is null or not (p_lat between -90 and 90) or not (p_lng between -180 and 180) then raise exception 'bad position'; end if;
  update tb_loads set pos_lat = p_lat, pos_lng = p_lng, pos_at = now(), at_to = coalesce(at_to, case when tb_km(p_lat, p_lng, to_lat, to_lng) < 1.5 then now() end) where u = coalesce(crew_id, driver_id) and status = 'loaded';
  has_load := found;
  if only_load then return json_build_object(case when has_load then 'near' else 'gone' end, case when has_load then '[]'::jsonb else 'true'::jsonb end); end if; -- доставлено: телефон вимикає службу сам
  if not exists (select 1 from tb_group_members where user_id = u) then
    delete from tb_locations where user_id = u;
    return json_build_object(case when has_load then 'near' else 'gone' end, case when has_load then '[]'::jsonb else 'true'::jsonb end);
  end if;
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

-- ---------- сповіщення: база сама викликає функцію notify-load ----------
do $$ begin create extension if not exists pg_net; exception when others then raise notice 'pg_net: %', sqlerrm; end $$;
create or replace function public.tb_load_push() returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    perform net.http_post(url := 'https://uftcnjfqkazlertwsrfx.supabase.co/functions/v1/notify-load', body := jsonb_build_object('id', new.id));
  exception when others then null; -- сповіщення не вийшло: сам вантаж від цього не страждає
  end;
  return null;
end $$;
revoke all on function public.tb_load_push() from public, anon, authenticated;
drop trigger if exists tb_load_push on public.tb_load_events;
create trigger tb_load_push after insert on public.tb_load_events for each row execute function public.tb_load_push();

-- ---------- миттєве оновлення: база штовхає «перевір» у телефони обох сторін (Realtime broadcast, без даних) ----------
-- Тема – «tb-u-<id користувача>», для дошки водіїв – «tb-board». У повідомленні нічого немає, додаток сам перечитує свої вантажі.
create or replace function public.tb_loads_ping() returns trigger language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  begin
    for u in select distinct x from unnest(array[new.logist_id, new.driver_id, new.target_id,
        case when tg_op = 'UPDATE' then old.driver_id end, case when tg_op = 'UPDATE' then old.target_id end]) x where x is not null loop
      perform realtime.send('{}'::jsonb, 'ping', 'tb-u-' || u::text, false);
    end loop;
    if (tg_op = 'INSERT' and new.status = 'open') or (tg_op = 'UPDATE' and (old.status = 'open') <> (new.status = 'open')) or (tg_op = 'UPDATE' and old.partners_until is distinct from new.partners_until) then
      perform realtime.send('{}'::jsonb, 'ping', 'tb-board', false);
    end if;
  exception when others then null; -- оновлення лише прискорює екран; вантаж від цього не залежить
  end;
  return null;
end $$;
drop trigger if exists tb_loads_ping on public.tb_loads;
create trigger tb_loads_ping after insert or update on public.tb_loads for each row execute function public.tb_loads_ping();
create or replace function public.tb_bids_ping() returns trigger language plpgsql security definer set search_path = public as $$
declare r record; o uuid;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  begin
    select logist_id into o from tb_loads where id = r.load_id;
    if o is not null then perform realtime.send('{}'::jsonb, 'ping', 'tb-u-' || o::text, false); end if;
    perform realtime.send('{}'::jsonb, 'ping', 'tb-u-' || r.driver_id::text, false);
  exception when others then null;
  end;
  return null;
end $$;
drop trigger if exists tb_bids_ping on public.tb_bids;
create trigger tb_bids_ping after insert or update or delete on public.tb_bids for each row execute function public.tb_bids_ping();
revoke all on function public.tb_loads_ping(), public.tb_bids_ping() from public, anon, authenticated;

-- ================= біржа 2: збережені пошуки, чат, торг, флот, відгуки, нагадування =================

-- ---------- збережені пошуки: новий вантаж підходить – водієві пуш ----------
create table if not exists public.tb_alerts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  q text, kmin numeric(6, 2), body text, wmax integer, lat double precision, lng double precision, r integer,
  created_at timestamptz not null default now()
);
create index if not exists tb_alerts_user on public.tb_alerts (user_id);
alter table public.tb_alerts enable row level security;
create or replace function public.tb_alert_add(p jsonb) returns bigint language plpgsql security definer set search_path = public as $$
declare r bigint;
begin
  perform tb_role_is('driver');
  if (select count(*) from tb_alerts where user_id = auth.uid()) >= 10 then raise exception 'too_many'; end if;
  insert into tb_alerts (user_id, q, kmin, body, wmax, lat, lng, r)
    values (auth.uid(), left(nullif(trim(p->>'q'), ''), 80), nullif(p->>'kmin', '')::numeric, nullif(nullif(p->>'body', ''), 'any'), nullif(p->>'wmax', '')::int,
      case when coalesce((p->>'r')::int, 0) > 0 then round((p->>'lat')::numeric, 2) end, case when coalesce((p->>'r')::int, 0) > 0 then round((p->>'lng')::numeric, 2) end, nullif((p->>'r')::int, 0))
    returning id into r;
  return r;
end $$;
create or replace function public.tb_alerts_list() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(a) - 'user_id' - 'lat' - 'lng' order by a.created_at), '[]') from tb_alerts a where a.user_id = auth.uid()
$$;
create or replace function public.tb_alert_del(p_id bigint) returns void language sql security definer set search_path = public as $$
  delete from tb_alerts where id = p_id and user_id = auth.uid()
$$;
-- кожне слово пошуку – початок слова в місті, країні чи вантажі
create or replace function public.tb_alert_hit(a tb_alerts, l tb_loads) returns boolean language sql stable set search_path = public as $$
  select (a.q is null or not exists (select 1 from regexp_split_to_table(lower(a.q), '\s+') w where w <> '' and
      lower(concat_ws(' ', l.from_label, l.to_label, l.info->>'cargo', (select string_agg(x->>'label', ' ') from jsonb_array_elements(case when jsonb_typeof(l.info->'stops') = 'array' then l.info->'stops' else '[]' end) x)))
        !~ ('\m' || regexp_replace(w, '([^[:alnum:]])', '\\\1', 'g'))))
    and (a.kmin is null or (l.price is not null and l.km > 0 and l.price / l.km >= a.kmin))
    and (a.body is null or coalesce(l.info->>'body', 'any') in ('any', a.body))
    and (a.wmax is null or l.weight is null or l.weight <= a.wmax)
    and (a.r is null or tb_km(a.lat, a.lng, l.from_lat, l.from_lng) <= a.r)
$$;
create or replace function public.tb_alerts_fire() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'open' and new.target_id is null and new.partners_until is null and tb_firm_ok(new.logist_id) then
    begin
      insert into tb_load_events (user_id, load_id, kind)
        select distinct a.user_id, new.id, 'alert' from tb_alerts a join tb_people p on p.user_id = a.user_id and p.role = 'driver'
        where a.user_id <> new.logist_id and tb_alert_hit(a, new) limit 500;
    exception when others then null; -- пошук лише підказка: вантаж викладається будь-що
    end;
  end if;
  return null;
end $$;
drop trigger if exists tb_alerts_fire on public.tb_loads;
create trigger tb_alerts_fire after insert on public.tb_loads for each row execute function public.tb_alerts_fire();

-- ---------- торг: логіст відповідає на ставку своєю ціною, водій погоджується ----------
create or replace function public.tb_bid_counter(p_id uuid, p_driver uuid, p_price numeric) returns void language plpgsql security definer set search_path = public as $$
begin
  perform tb_role_is('logist');
  if p_price is null or p_price <= 0 or p_price >= 1000000 then raise exception 'bad_price'; end if;
  update tb_bids b set counter = p_price from tb_loads l where l.id = p_id and l.logist_id = auth.uid() and l.status = 'open' and b.load_id = l.id and b.driver_id = p_driver and not b.declined;
  if not found then raise exception 'gone'; end if;
  perform tb_event(p_driver, p_id, 'counter');
end $$;
create or replace function public.tb_counter_ok(p_id uuid, p_price numeric) returns void language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  perform tb_ready('driver');
  update tb_loads l set status = 'taken', driver_id = auth.uid(), agreed = b.counter, updated_at = now()
    from tb_bids b where l.id = p_id and l.status = 'open' and b.load_id = l.id and b.driver_id = auth.uid() and not b.declined and b.counter = p_price and tb_firm_ok(l.logist_id)
    returning l.logist_id into o;
  if o is null then raise exception 'gone'; end if;
  delete from tb_free where user_id = auth.uid();
  perform tb_event(o, p_id, 'taken');
end $$;

-- ---------- чат по вантажу: окрема розмова логіста з кожним водієм ----------
create table if not exists public.tb_msgs (
  id bigint generated always as identity primary key,
  load_id uuid not null references public.tb_loads on delete cascade,
  driver_id uuid not null references auth.users on delete cascade, -- з ким розмова
  from_user uuid not null references auth.users on delete cascade,
  txt text not null check (length(txt) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists tb_msgs_thread on public.tb_msgs (load_id, driver_id, id);
create table if not exists public.tb_msg_seen (
  load_id uuid not null references public.tb_loads on delete cascade, driver_id uuid not null, user_id uuid not null references auth.users on delete cascade,
  last_id bigint not null default 0, primary key (load_id, driver_id, user_id)
);
alter table public.tb_msgs enable row level security;
alter table public.tb_msg_seen enable row level security;

-- ---------- відгуки: про іншу сторону вантажу ----------
create or replace function public.tb_reviews(p_id uuid, p_driver uuid default null) returns jsonb language sql stable security definer set search_path = public as $$
  with u as (select case when auth.uid() = l.logist_id then coalesce(p_driver, l.driver_id) else l.logist_id end as id from tb_loads l
    where l.id = p_id and (auth.uid() = l.logist_id or auth.uid() in (l.driver_id, l.target_id, l.crew_id) or (l.status = 'open' and l.target_id is null)))
  select jsonb_build_object('stars', tb_stars(u.id), 'trust', tb_trust(u.id), 'list', coalesce((select jsonb_agg(jsonb_build_object('stars', r.stars, 'txt', r.txt, 'at', r.created_at) order by r.created_at desc)
    from (select * from tb_ratings r where r.to_user = u.id and r.txt is not null order by r.created_at desc limit 30) r), '[]')) from u
$$;

-- ---------- флот: фірма водія з кількома водіями й машинами ----------
create table if not exists public.tb_fleet (
  owner_id uuid not null references auth.users on delete cascade,
  driver_id uuid not null references auth.users on delete cascade unique, -- водій – лише в одному флоті
  vehicle text, created_at timestamptz not null default now(),
  primary key (owner_id, driver_id)
);
alter table public.tb_fleet enable row level security;
alter table public.tb_people add column if not exists fleet_code text unique; -- код, за яким водій приєднується до флоту
create or replace function public.tb_fleet_code() returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  perform tb_role_is('driver');
  if exists (select 1 from tb_fleet where driver_id = auth.uid()) then raise exception 'in_fleet'; end if;
  c := upper(substr(md5(gen_random_uuid()::text), 1, 8));
  update tb_people set fleet_code = c where user_id = auth.uid();
  return c;
end $$;
create or replace function public.tb_fleet_join(p_code text) returns text language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  perform tb_role_is('driver');
  select user_id into o from tb_people where fleet_code = upper(trim(p_code)) and user_id <> auth.uid();
  if o is null then raise exception 'bad_code'; end if;
  if exists (select 1 from tb_fleet where owner_id = auth.uid()) then raise exception 'has_fleet'; end if;
  insert into tb_fleet (owner_id, driver_id) values (o, auth.uid()) on conflict (driver_id) do update set owner_id = excluded.owner_id, created_at = now();
  return (select company from tb_people where user_id = o);
end $$;
create or replace function public.tb_fleet_list() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', (select fleet_code from tb_people where user_id = auth.uid()),
    'owner', (select jsonb_build_object('name', p.name, 'company', p.company) from tb_fleet f join tb_people p on p.user_id = f.owner_id where f.driver_id = auth.uid()),
    'crew', coalesce((select jsonb_agg(jsonb_build_object('id', p.user_id, 'name', p.name, 'phone', p.phone, 'vehicle', coalesce(f.vehicle, p.vehicle),
        'load', (select jsonb_build_object('from', l.from_label, 'to', l.to_label, 'status', l.status) from tb_loads l where l.crew_id = p.user_id and l.status in ('taken', 'onway', 'loaded') order by l.load_date limit 1)) order by p.name)
      from tb_fleet f join tb_people p on p.user_id = f.driver_id where f.owner_id = auth.uid()), '[]'))
$$;
create or replace function public.tb_fleet_set(p_driver uuid, p_vehicle text, p_remove boolean default false) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_remove then delete from tb_fleet where driver_id = p_driver and (owner_id = auth.uid() or driver_id = auth.uid());
    update tb_loads set crew_id = null where crew_id = p_driver and driver_id <> p_driver and status in ('taken', 'onway', 'loaded') and (driver_id = auth.uid() or p_driver = auth.uid());
  else update tb_fleet set vehicle = left(nullif(trim(p_vehicle), ''), 60) where owner_id = auth.uid() and driver_id = p_driver;
  end if;
end $$;
-- власник флоту вибирає, хто їде (або сам)
create or replace function public.tb_load_crew(p_id uuid, p_driver uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_driver is not null and p_driver <> auth.uid() and not exists (select 1 from tb_fleet where owner_id = auth.uid() and driver_id = p_driver) then raise exception 'gone'; end if;
  update tb_loads set crew_id = nullif(p_driver, auth.uid()), updated_at = now() where id = p_id and driver_id = auth.uid() and status in ('taken', 'onway', 'loaded');
  if not found then raise exception 'gone'; end if;
  if p_driver is not null and p_driver <> auth.uid() then perform tb_event(p_driver, p_id, 'crew'); end if;
end $$;
-- realtime: водієві з флоту теж «перевір»
create or replace function public.tb_crew_ping() returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if new.crew_id is not null then perform realtime.send('{}'::jsonb, 'ping', 'tb-u-' || new.crew_id::text, false); end if;
    if tg_op = 'UPDATE' and old.crew_id is not null and old.crew_id is distinct from new.crew_id then perform realtime.send('{}'::jsonb, 'ping', 'tb-u-' || old.crew_id::text, false); end if;
  exception when others then null;
  end;
  return null;
end $$;
drop trigger if exists tb_crew_ping on public.tb_loads;
create trigger tb_crew_ping after insert or update of crew_id, status, at_from, at_to on public.tb_loads for each row execute function public.tb_crew_ping();

-- ---------- строки документів водія: нагадування за 30 і 7 днів ----------
alter table public.tb_people add column if not exists lic_until date; -- ліцензія ЄС на перевезення
alter table public.tb_people add column if not exists dl_until date; -- посвідчення водія
create or replace function public.tb_dates_set(p_lic date, p_dl date) returns void language sql security definer set search_path = public as $$
  update tb_people set lic_until = p_lic, dl_until = p_dl where user_id = auth.uid()
$$;
create or replace function public.tb_doc_remind() returns void language sql security definer set search_path = public as $$
  insert into tb_load_events (user_id, kind)
    select user_id, 'doc_exp' from tb_people
    where (select bool_or(d - current_date in (30, 7, 1)) from unnest(array[ins_until, lic_until, dl_until]) d where d is not null)
$$;
do $$ begin
  create extension if not exists pg_cron;
  perform cron.unschedule('tb-doc-remind') where exists (select 1 from cron.job where jobname = 'tb-doc-remind');
  perform cron.schedule('tb-doc-remind', '0 7 * * *', 'select public.tb_doc_remind()');
exception when others then raise notice 'pg_cron: %', sqlerrm; end $$;

revoke all on function public.tb_alert_add(jsonb), public.tb_alerts_list(), public.tb_alert_del(bigint), public.tb_bid_counter(uuid, uuid, numeric), public.tb_counter_ok(uuid, numeric),
  public.tb_msg_send(uuid, uuid, text), public.tb_msgs_get(uuid, uuid), public.tb_msg_unread(), public.tb_reviews(uuid, uuid), public.tb_fleet_code(), public.tb_fleet_join(text), public.tb_fleet_list(),
  public.tb_fleet_set(uuid, text, boolean), public.tb_load_crew(uuid, uuid), public.tb_dates_set(date, date) from public, anon;
grant execute on function public.tb_alert_add(jsonb), public.tb_alerts_list(), public.tb_alert_del(bigint), public.tb_bid_counter(uuid, uuid, numeric), public.tb_counter_ok(uuid, numeric),
  public.tb_msg_send(uuid, uuid, text), public.tb_msgs_get(uuid, uuid), public.tb_msg_unread(), public.tb_reviews(uuid, uuid), public.tb_fleet_code(), public.tb_fleet_join(text), public.tb_fleet_list(),
  public.tb_fleet_set(uuid, text, boolean), public.tb_load_crew(uuid, uuid), public.tb_dates_set(date, date) to authenticated;
revoke all on function public.tb_msg_side(uuid, uuid), public.tb_alert_hit(tb_alerts, tb_loads), public.tb_alerts_fire(), public.tb_doc_remind(), public.tb_crew_ping() from public, anon, authenticated;
grant select on public.tb_msgs to service_role;

-- ================= історія вантажу й лічильники біржі =================
-- хроніка: що сталося з вантажем і коли (для суперечок про оплату чи запізнення). Пише база сама – тригером, тож нічого не пропускає
create table if not exists public.tb_load_log (
  id bigint generated always as identity primary key,
  load_id uuid not null references public.tb_loads on delete cascade,
  at timestamptz not null default now(),
  kind text not null, by_user uuid, data jsonb
);
create index if not exists tb_load_log_load on public.tb_load_log (load_id, id);
alter table public.tb_load_log enable row level security;
create or replace function public.tb_load_logger() returns trigger language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  begin
    if tg_op = 'INSERT' then
      insert into tb_load_log (load_id, kind, by_user, data) values (new.id, 'posted', u, jsonb_build_object('price', new.price, 'direct', new.target_id is not null));
      return null;
    end if;
    if old.status is distinct from new.status then
      insert into tb_load_log (load_id, kind, by_user, data) values (new.id, case when new.status = 'open' and old.status <> 'open' then 'returned' else new.status end, u,
        jsonb_build_object('price', coalesce(new.agreed, new.price)));
    end if;
    if old.price is distinct from new.price and new.status = 'open' then insert into tb_load_log (load_id, kind, by_user, data) values (new.id, 'price', u, jsonb_build_object('old', old.price, 'new', new.price)); end if;
    if old.order_ok_at is null and new.order_ok_at is not null then insert into tb_load_log (load_id, kind, by_user) values (new.id, 'order_ok', u); end if;
    if old.at_from is null and new.at_from is not null then insert into tb_load_log (load_id, at, kind) values (new.id, new.at_from, 'at_from'); end if;
    if old.at_to is null and new.at_to is not null then insert into tb_load_log (load_id, at, kind) values (new.id, new.at_to, 'at_to'); end if;
    if coalesce(jsonb_array_length(new.pod), 0) > coalesce(jsonb_array_length(old.pod), 0) then insert into tb_load_log (load_id, kind, by_user, data) values (new.id, 'pod', u, jsonb_build_object('n', jsonb_array_length(new.pod))); end if;
    if new.inv is not null and (old.inv is null or old.inv->>'no' is distinct from new.inv->>'no' or old.inv->>'total' is distinct from new.inv->>'total') then
      insert into tb_load_log (load_id, kind, by_user, data) values (new.id, 'invoice', u, jsonb_build_object('no', new.inv->>'no', 'total', new.inv->>'total', 'due', new.inv->>'due')); end if;
    if old.pay_sent_at is distinct from new.pay_sent_at then insert into tb_load_log (load_id, kind, by_user) values (new.id, case when new.pay_sent_at is null then 'pay_sent_off' else 'pay_sent' end, u); end if;
    if old.paid_at is distinct from new.paid_at then insert into tb_load_log (load_id, kind, by_user) values (new.id, case when new.paid_at is null then 'paid_off' else 'paid' end, u); end if;
    if old.crew_id is distinct from new.crew_id then insert into tb_load_log (load_id, kind, by_user, data) values (new.id, 'crew', u, jsonb_build_object('name', (select name from tb_people where user_id = new.crew_id))); end if;
  exception when others then null; -- хроніка не має заважати самому вантажу
  end;
  return null;
end $$;
drop trigger if exists tb_load_logger on public.tb_loads;
create trigger tb_load_logger after insert or update on public.tb_loads for each row execute function public.tb_load_logger();
create or replace function public.tb_bid_logger() returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if tg_op = 'INSERT' or old.price is distinct from new.price then
      insert into tb_load_log (load_id, kind, by_user, data) values (new.load_id, 'bid', new.driver_id, jsonb_build_object('driver', new.driver_id, 'price', new.price, 'name', (select name from tb_people where user_id = new.driver_id))); end if;
    if tg_op = 'UPDATE' and old.counter is distinct from new.counter and new.counter is not null then
      insert into tb_load_log (load_id, kind, by_user, data) values (new.load_id, 'counter', auth.uid(), jsonb_build_object('driver', new.driver_id, 'price', new.counter, 'name', (select name from tb_people where user_id = new.driver_id))); end if;
    if tg_op = 'UPDATE' and not old.declined and new.declined then
      insert into tb_load_log (load_id, kind, by_user, data) values (new.load_id, 'bid_no', auth.uid(), jsonb_build_object('driver', new.driver_id, 'price', new.price, 'name', (select name from tb_people where user_id = new.driver_id))); end if;
  exception when others then null;
  end;
  return null;
end $$;
drop trigger if exists tb_bid_logger on public.tb_bids;
create trigger tb_bid_logger after insert or update on public.tb_bids for each row execute function public.tb_bid_logger();
-- хто що бачить: логіст – усе; водій – своє (чужі ставки й торг з іншими водіями не бачить)
create or replace function public.tb_load_history(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l tb_loads; me uuid := auth.uid();
begin
  select * into l from tb_loads where id = p_id and (logist_id = me or driver_id = me or crew_id = me or target_id = me);
  if not found then raise exception 'gone'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('at', x.at, 'kind', x.kind, 'me', x.by_user = me, 'data', x.data) order by x.at, x.id), '[]') from (
    select g.id, g.at, g.kind, g.by_user, case when me = l.crew_id and me <> l.driver_id then g.data - 'price' - 'total' - 'old' - 'new' else g.data end as data from tb_load_log g
    where g.load_id = p_id and (me = l.logist_id or g.kind not in ('bid', 'counter', 'bid_no') or g.data->>'driver' = me::text)
      and not (me = l.crew_id and me <> l.driver_id and g.kind in ('invoice', 'pay_sent', 'pay_sent_off', 'paid', 'paid_off'))
    union all -- вантажі, викладені до появи хроніки
    select 0, l.created_at, 'posted', l.logist_id, null where not exists (select 1 from tb_load_log g where g.load_id = p_id and g.kind = 'posted')) x);
end $$;
-- лічильники біржі для нових людей: щоб порожня дошка не виглядала мертвою (лише числа, нічиїх даних)
create or replace function public.tb_market_stats() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'drivers', (select count(*) from tb_people where role = 'driver'),
    'free', (select count(*) from tb_free where until > now()),
    'logists', (select count(*) from tb_people where role = 'logist' and vat_status = 'ok'),
    'open', (select count(*) from tb_loads where status = 'open' and load_date >= current_date - 1),
    'week', (select count(*) from tb_loads where created_at > now() - interval '7 days'))
$$;
revoke all on function public.tb_load_logger(), public.tb_bid_logger() from public, anon, authenticated;
revoke all on function public.tb_load_history(uuid), public.tb_market_stats() from public, anon;
grant execute on function public.tb_load_history(uuid), public.tb_market_stats() to authenticated;

-- ---------- чат у флоті: водій фірми пише в ту саму розмову, що й фірма, і бачить відповіді логіста ----------
create or replace function public.tb_msg_thread(p_id uuid, p_driver uuid) returns uuid language sql stable security definer set search_path = public as $$
  select case when auth.uid() = l.crew_id and p_driver = auth.uid() and l.driver_id is not null and l.driver_id <> auth.uid() then l.driver_id else p_driver end from tb_loads l where l.id = p_id
$$;
create or replace function public.tb_msg_side(p_id uuid, p_driver uuid) returns uuid language sql stable security definer set search_path = public as $$
  select case when auth.uid() = l.logist_id then p_driver when auth.uid() = p_driver then l.logist_id when auth.uid() = l.crew_id and p_driver = l.driver_id then l.logist_id end
  from tb_loads l where l.id = p_id and (p_driver in (l.driver_id, l.target_id, l.crew_id) or exists (select 1 from tb_bids b where b.load_id = l.id and b.driver_id = p_driver))
$$;
create or replace function public.tb_msg_send(p_id uuid, p_driver uuid, p_text text) returns void language plpgsql security definer set search_path = public as $$
declare d uuid := coalesce(tb_msg_thread(p_id, p_driver), p_driver); o uuid := tb_msg_side(p_id, d); quiet boolean; l tb_loads; u uuid;
begin
  if o is null then raise exception 'gone'; end if;
  if coalesce(trim(p_text), '') = '' then return; end if;
  if (select count(*) from tb_msgs where from_user = auth.uid() and created_at > now() - interval '1 hour') >= 120 then raise exception 'too_many'; end if;
  quiet := exists (select 1 from tb_msgs where load_id = p_id and driver_id = d and from_user = auth.uid() and created_at > now() - interval '3 minutes');
  insert into tb_msgs (load_id, driver_id, from_user, txt) values (p_id, d, auth.uid(), left(trim(p_text), 1000));
  select * into l from tb_loads where id = p_id;
  -- хто ще в розмові: фірма і її водій бачать одне одного
  for u in select distinct x from unnest(array[o, case when l.crew_id is not null and d = l.driver_id then l.crew_id end, case when d = l.driver_id then l.driver_id end]) x where x is not null and x <> auth.uid() loop
    if not quiet then perform tb_event(u, p_id, 'msg'); end if; -- кілька повідомлень підряд – один пуш
    begin perform realtime.send(jsonb_build_object('chat', p_id), 'ping', 'tb-u-' || u::text, false); exception when others then null; end;
  end loop;
end $$;
create or replace function public.tb_msgs_get(p_id uuid, p_driver uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare d uuid := coalesce(tb_msg_thread(p_id, p_driver), p_driver); r jsonb; m bigint;
begin
  if tb_msg_side(p_id, d) is null then raise exception 'gone'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'me', from_user = auth.uid(), 'txt', txt, 'at', created_at) order by id), '[]'), max(id) into r, m
    from (select * from tb_msgs where load_id = p_id and driver_id = d order by id desc limit 200) x;
  if m is not null then insert into tb_msg_seen values (p_id, d, auth.uid(), m) on conflict (load_id, driver_id, user_id) do update set last_id = greatest(tb_msg_seen.last_id, excluded.last_id); end if;
  return r;
end $$;
create or replace function public.tb_msg_unread() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('load', x.load_id, 'driver', x.drv, 'n', x.n)), '[]') from (
    select m.load_id, case when l.crew_id = auth.uid() and m.driver_id = l.driver_id then auth.uid() else m.driver_id end as drv, count(*) as n from tb_msgs m join tb_loads l on l.id = m.load_id
    where m.from_user <> auth.uid() and (l.logist_id = auth.uid() or m.driver_id = auth.uid() or (l.crew_id = auth.uid() and m.driver_id = l.driver_id)) and m.created_at > now() - interval '60 days'
      and m.id > coalesce((select s.last_id from tb_msg_seen s where s.load_id = m.load_id and s.driver_id = m.driver_id and s.user_id = auth.uid()), 0)
    group by 1, 2) x
$$;
revoke all on function public.tb_msg_thread(uuid, uuid) from public, anon, authenticated;

-- ---------- збережені пошуки й вантажі «спершу для своїх»: коли вікно для своїх закінчилось, сповіщаємо решту ----------
create or replace function public.tb_alerts_late() returns void language sql security definer set search_path = public as $$
  insert into tb_load_events (user_id, load_id, kind)
    select distinct a.user_id, l.id, 'alert' from tb_loads l join tb_alerts a on a.user_id <> l.logist_id join tb_people p on p.user_id = a.user_id and p.role = 'driver'
    where l.status = 'open' and l.target_id is null and l.partners_until > now() - interval '5 minutes' and l.partners_until <= now() and tb_firm_ok(l.logist_id)
      and not exists (select 1 from tb_partners pp where pp.logist_id = l.logist_id and pp.driver_id = a.user_id) and tb_alert_hit(a, l)
$$;
revoke all on function public.tb_alerts_late() from public, anon, authenticated;
do $$ begin
  perform cron.unschedule('tb-alerts-late') where exists (select 1 from cron.job where jobname = 'tb-alerts-late');
  perform cron.schedule('tb-alerts-late', '*/5 * * * *', 'select public.tb_alerts_late()');
exception when others then raise notice 'pg_cron: %', sqlerrm; end $$;
-- ================= запрошення й електронний CMR =================
-- ---------- хто прийшов за чиїм запрошенням (посилання з ?ref=перші 8 знаків id) ----------
alter table public.tb_people add column if not exists ref_by uuid references auth.users on delete set null;
create or replace function public.tb_ref_set(p_code text) returns boolean language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if auth.uid() is null or p_code !~ '^[0-9a-f]{8}$' then return false; end if;
  if not exists (select 1 from auth.users where id = auth.uid() and created_at > now() - interval '14 days') then return false; end if; -- лише новий акаунт
  select user_id into o from tb_people where user_id::text like p_code || '%' and user_id <> auth.uid() limit 1;
  if o is null then return false; end if;
  update tb_people set ref_by = o where user_id = auth.uid() and ref_by is null;
  return found;
end $$;
create or replace function public.tb_ref_stats() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('n', count(*), 'active', count(*) filter (where exists (select 1 from tb_loads l where l.logist_id = p.user_id or l.driver_id = p.user_id)))
  from tb_people p where p.ref_by = auth.uid()
$$;

-- ---------- e-CMR: відправник і отримувач підписують на СВОЄМУ телефоні за посиланням / QR ----------
-- водій лише показує QR. Разом з підписом зберігаємо, хто й де підписав: ім'я, контакт, час, GPS і IP пристрою, і чи це був телефон водія
create table if not exists public.tb_ecmr (
  id uuid primary key default gen_random_uuid(),
  load_id uuid not null references public.tb_loads on delete cascade,
  role text not null check (role in ('sender', 'receiver')),
  token text not null unique,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  signed_at timestamptz, name text, company text, contact text, remarks text,
  strokes jsonb, geo jsonb, ua text, ip text, same_device boolean,
  unique (load_id, role)
);
alter table public.tb_ecmr enable row level security;
create or replace function public.tb_ecmr_new(p_id uuid, p_role text) returns text language plpgsql security definer set search_path = public as $$
declare t text := replace(gen_random_uuid()::text, '-', '') || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
begin
  if p_role not in ('sender', 'receiver') then raise exception 'bad_role'; end if;
  if not exists (select 1 from tb_loads where id = p_id and auth.uid() in (driver_id, crew_id) and status in ('taken', 'onway', 'loaded', 'delivered')) then raise exception 'gone'; end if;
  insert into tb_ecmr (load_id, role, token, created_by) values (p_id, p_role, t, auth.uid())
    on conflict (load_id, role) do update set token = excluded.token, created_at = now(), created_by = excluded.created_by where tb_ecmr.signed_at is null;
  return (select token from tb_ecmr where load_id = p_id and role = p_role and signed_at is null);
end $$;
-- сторінка підпису (без входу): що підписують. Посилання живе 3 дні
create or replace function public.tb_ecmr_info(p_token text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('role', e.role, 'signed', e.signed_at, 'from', l.from_label, 'to', l.to_label, 'from_addr', l.from_addr, 'to_addr', l.to_addr,
    'date', l.load_date, 'udate', l.unload_date, 'cargo', l.info->>'cargo', 'weight', l.weight, 'pallets', l.info->>'pallets', 'note', l.note,
    'carrier', (select coalesce(p.company, p.name) from tb_people p where p.user_id = l.driver_id), 'driver', (select p.name from tb_people p where p.user_id = coalesce(l.crew_id, l.driver_id)),
    'shipper', (select coalesce(p.company, p.name) from tb_people p where p.user_id = l.logist_id), 'vehicle', (select p.vehicle from tb_people p where p.user_id = coalesce(l.crew_id, l.driver_id)),
    'lat', case when e.role = 'sender' then l.from_lat else l.to_lat end, 'lng', case when e.role = 'sender' then l.from_lng else l.to_lng end)
  from tb_ecmr e join tb_loads l on l.id = e.load_id
  where e.token = p_token and length(p_token) >= 20 and (e.signed_at is not null or e.created_at > now() - interval '3 days')
$$;
create or replace function public.tb_ecmr_sign(p_token text, p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare e tb_ecmr; l tb_loads; h json; v_ip text; /* not «ip»: that is also a column of tb_ecmr (ambiguous name = every signature refused) */
begin
  select * into e from tb_ecmr where token = p_token and length(p_token) >= 20 and signed_at is null and created_at > now() - interval '3 days';
  if not found then raise exception 'gone'; end if;
  if coalesce(trim(p->>'name'), '') = '' or coalesce(trim(p->>'contact'), '') = '' then raise exception 'need_name'; end if;
  if jsonb_typeof(p->'strokes') <> 'array' or jsonb_array_length(p->'strokes') = 0 or length((p->'strokes')::text) > 60000 then raise exception 'need_sign'; end if;
  select * into l from tb_loads where id = e.load_id;
  begin h := current_setting('request.headers', true)::json; v_ip := split_part(coalesce(h->>'x-forwarded-for', h->>'x-real-ip', ''), ',', 1); exception when others then v_ip := null; end;
  update tb_ecmr set signed_at = now(), name = left(trim(p->>'name'), 80), company = left(nullif(trim(p->>'company'), ''), 120), contact = left(trim(p->>'contact'), 80),
      remarks = left(nullif(trim(p->>'remarks'), ''), 500), strokes = p->'strokes',
      geo = case when jsonb_typeof(p->'geo') = 'object' then jsonb_build_object('lat', (p->'geo'->>'lat')::numeric, 'lng', (p->'geo'->>'lng')::numeric, 'acc', (p->'geo'->>'acc')::numeric) end,
      ua = left(p->>'ua', 300), ip = nullif(v_ip, ''),
      same_device = auth.uid() is not null and auth.uid() in (l.driver_id, l.crew_id) or (p->>'dev') in (l.driver_id::text, l.crew_id::text)
    where id = e.id;
  insert into tb_load_log (load_id, kind, data) values (l.id, 'ecmr', jsonb_build_object('role', e.role, 'name', left(trim(p->>'name'), 80)));
  perform tb_event(coalesce(l.crew_id, l.driver_id), l.id, 'ecmr');
  if l.crew_id is not null and l.crew_id <> l.driver_id then perform tb_event(l.driver_id, l.id, 'ecmr'); end if;
  perform tb_event(l.logist_id, l.id, 'ecmr');
end $$;
-- для учасників вантажу: що вже підписано (посилання бачить лише водій)
create or replace function public.tb_ecmr_list(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l tb_loads; me uuid := auth.uid();
begin
  select * into l from tb_loads where id = p_id and me in (logist_id, driver_id, crew_id);
  if not found then raise exception 'gone'; end if;
  return (select coalesce(jsonb_object_agg(e.role, jsonb_build_object('signed', e.signed_at, 'name', e.name, 'company', e.company, 'contact', e.contact, 'remarks', e.remarks,
      'strokes', e.strokes, 'geo', e.geo, 'ip', e.ip, 'same_device', e.same_device, 'token', case when me in (l.driver_id, l.crew_id) and e.signed_at is null and e.created_at > now() - interval '3 days' then e.token end)), '{}')
    from tb_ecmr e where e.load_id = p_id);
end $$;
revoke all on function public.tb_ref_set(text), public.tb_ref_stats(), public.tb_ecmr_new(uuid, text), public.tb_ecmr_list(uuid) from public, anon;
grant execute on function public.tb_ref_set(text), public.tb_ref_stats(), public.tb_ecmr_new(uuid, text), public.tb_ecmr_list(uuid) to authenticated;
revoke all on function public.tb_ecmr_info(text), public.tb_ecmr_sign(text, jsonb) from public;
grant execute on function public.tb_ecmr_info(text), public.tb_ecmr_sign(text, jsonb) to anon, authenticated;
