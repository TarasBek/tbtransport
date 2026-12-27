-- Errors that users run into, for the app owner only (screen «Errors» in the Cabinet).
-- No access to the table from the app: everything goes through the three functions below.
create table if not exists public.tb_errors (
  sig text not null,
  user_id uuid not null references auth.users on delete cascade,
  msg text not null,
  page text not null default '',
  stack text not null default '',
  ver text not null default '',
  device text not null default '',
  n int not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (sig, user_id)
);
alter table public.tb_errors enable row level security;
revoke all on public.tb_errors from anon, authenticated;

-- one error of the signed-in user; the same one again only counts up. At most 50 different ones per user, kept 60 days
create or replace function public.tb_error_add(p_msg text, p_page text, p_stack text, p_ver text, p_device text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  m text := left(coalesce(p_msg, ''), 300);
  pg text := left(coalesce(p_page, ''), 80);
  s text := md5(m || '|' || pg);
begin
  if me is null or m = '' then return; end if;
  delete from tb_errors where last_at < now() - interval '60 days';
  update tb_errors set n = least(n + 1, 100000), last_at = now(), stack = left(coalesce(p_stack, ''), 1500),
    ver = left(coalesce(p_ver, ''), 40), device = left(coalesce(p_device, ''), 80)
    where sig = s and user_id = me;
  if found or (select count(*) from tb_errors where user_id = me) >= 50 then return; end if;
  insert into tb_errors (sig, user_id, msg, page, stack, ver, device)
    values (s, me, m, pg, left(coalesce(p_stack, ''), 1500), left(coalesce(p_ver, ''), 40), left(coalesce(p_device, ''), 80))
    on conflict do nothing;
end $$;
revoke all on function public.tb_error_add(text, text, text, text, text) from public, anon;
grant execute on function public.tb_error_add(text, text, text, text, text) to authenticated;

-- the owner's list: the same error of several users is one line
create or replace function public.tb_errors_list() returns json
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_app_admin() then raise exception 'not allowed'; end if;
  return (select coalesce(json_agg(x order by x.last_at desc), '[]'::json) from (
    select e.sig, max(e.msg) as msg, max(e.page) as page, sum(e.n)::int as n, min(e.first_at) as first_at, max(e.last_at) as last_at,
      (array_agg(e.stack order by e.last_at desc))[1] as stack,
      (array_agg(e.ver order by e.last_at desc))[1] as ver,
      (array_agg(e.device order by e.last_at desc))[1] as device,
      array_agg(u.email::text order by e.last_at desc) as who
    from tb_errors e join auth.users u on u.id = e.user_id
    group by e.sig order by max(e.last_at) desc limit 100) x);
end $$;
revoke all on function public.tb_errors_list() from public, anon;
grant execute on function public.tb_errors_list() to authenticated;

-- fixed: the error leaves the list; if it happens again, it comes back
create or replace function public.tb_error_fixed(p_sig text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'not allowed'; end if;
  delete from tb_errors where sig = p_sig;
end $$;
revoke all on function public.tb_error_fixed(text) from public, anon;
grant execute on function public.tb_error_fixed(text) to authenticated;
