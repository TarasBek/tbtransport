-- Аналітика додатка для власника (Кабінет → 🛠 Аналітика додатка).
-- Віддає дані лише тому, хто є в app_admins; іншим – помилка.
-- Суми заробітку й витрат інших людей сюди не входять – лише кількості.
create or replace function public.tb_admin_stats() returns json
language plpgsql stable security definer set search_path = public, auth as $$
declare res json;
begin
  if not public.is_app_admin() then raise exception 'not allowed'; end if;
  with u as (
    select au.id, au.email, au.created_at, au.last_sign_in_at, au.email_confirmed_at is not null as confirmed,
      coalesce(nullif(p.name, ''), nullif(s.state->>'name', ''), split_part(au.email, '@', 1)) as name,
      p.role, nullif(p.company, '') as company,
      (select count(*) from docs d where d.user_id = au.id and d.ns = 'fahrtenbuch' and d.data ? 'date') as trips,
      (select coalesce(sum(case when d.data->>'km' ~ '^[0-9]+(\.[0-9]+)?$' then (d.data->>'km')::numeric end), 0) from docs d where d.user_id = au.id and d.ns = 'fahrtenbuch') as km,
      (select count(*) from docs d where d.user_id = au.id and d.ns = 'ausgaben' and d.data ? 'amount') as expenses,
      (select max(t.app_build) from push_tokens t where t.user_id = au.id) as build,
      exists (select 1 from push_tokens t where t.user_id = au.id) as push,
      (select d.data->>'lang' from docs d where d.user_id = au.id and d.ns = '_profile' and d.id = 'me') as lang,
      s.user_id is not null as has_status,
      (select count(*) from tb_group_members g where g.user_id = au.id) as groups,
      (select count(*) from tb_loads l where l.logist_id = au.id) as loads_posted,
      (select count(*) from tb_loads l where l.driver_id = au.id) as loads_driven,
      (select count(*) from feedback f where f.user_id = au.id) as ideas,
      exists (select 1 from app_admins a where a.user_id = au.id) as admin,
      greatest(au.last_sign_in_at, s.updated_at,
        (select max(d.updated_at) from docs d where d.user_id = au.id),
        (select max(t.updated_at) from push_tokens t where t.user_id = au.id),
        (select l.updated_at from tb_locations l where l.user_id = au.id),
        (select max(e.created_at) from tb_load_events e where e.user_id = au.id)) as last_active
    from auth.users au
    left join tb_people p on p.user_id = au.id
    left join status s on s.user_id = au.id
  ),
  days as (select generate_series(current_date - 13, current_date, interval '1 day')::date as d),
  weeks as (select generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '1 week')::date as w)
  select json_build_object(
    'at', now(),
    'totals', (select json_build_object(
        'users', count(*), 'confirmed', count(*) filter (where confirmed),
        'new7', count(*) filter (where created_at > now() - interval '7 days'),
        'new30', count(*) filter (where created_at > now() - interval '30 days'),
        'act1', count(*) filter (where last_active > now() - interval '1 day'),
        'act7', count(*) filter (where last_active > now() - interval '7 days'),
        'act30', count(*) filter (where last_active > now() - interval '30 days'),
        'trips', sum(trips), 'km', round(sum(km)), 'expenses', sum(expenses),
        'u_trips', count(*) filter (where trips > 0), 'u_exp', count(*) filter (where expenses > 0),
        'u_status', count(*) filter (where has_status), 'u_groups', count(*) filter (where groups > 0),
        'u_loads', count(*) filter (where loads_posted > 0 or loads_driven > 0), 'u_push', count(*) filter (where push),
        'drivers', count(*) filter (where coalesce(role, 'driver') = 'driver'), 'logists', count(*) filter (where role = 'logist')) from u),
    'loads', (select json_build_object('total', count(*), 'open', count(*) filter (where status = 'open'),
        'delivered', count(*) filter (where status = 'delivered'), 'cancelled', count(*) filter (where status = 'cancelled'),
        'active', count(*) filter (where status not in ('open', 'delivered', 'cancelled')),
        'km', coalesce(sum(km) filter (where status = 'delivered'), 0),
        'bids', (select count(*) from tb_bids), 'ratings', (select count(*) from tb_ratings),
        'stars', (select round(avg(stars), 1) from tb_ratings)) from tb_loads),
    'groups', (select count(*) from tb_groups),
    'ideas', (select json_build_object('total', count(*), 'open', count(*) filter (where not done)) from feedback),
    'signups', (select json_agg(json_build_object('w', w, 'n', (select count(*) from u where date_trunc('week', u.created_at)::date = weeks.w)) order by w) from weeks),
    'activity', (select json_agg(json_build_object('d', d,
        'users', (select count(distinct x.user_id) from (select user_id, updated_at t from docs union all select user_id, created_at from feedback union all select user_id, created_at from tb_load_events union all select user_id, updated_at from status) x where x.t::date = days.d),
        'edits', (select count(*) from docs where updated_at::date = days.d)) order by d) from days),
    'builds', (select json_agg(json_build_object('b', build, 'n', n) order by build desc nulls last) from (select build, count(*) n from u group by build) q),
    'langs', (select json_agg(json_build_object('l', coalesce(lang, '—'), 'n', n) order by n desc) from (select lang, count(*) n from u group by lang) q),
    'people', (select json_agg(json_build_object('name', name, 'email', email, 'company', company, 'role', coalesce(role, 'driver'),
        'created', created_at, 'active', last_active, 'confirmed', confirmed, 'trips', trips, 'km', round(km), 'expenses', expenses,
        'build', build, 'push', push, 'lang', lang, 'status', has_status, 'groups', groups, 'posted', loads_posted, 'driven', loads_driven,
        'ideas', ideas, 'admin', admin) order by last_active desc nulls last) from u)
  ) into res;
  return res;
end $$;
revoke all on function public.tb_admin_stats() from public, anon;
grant execute on function public.tb_admin_stats() to authenticated;
