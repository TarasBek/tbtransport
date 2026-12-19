-- TB Transport – one-time update (run once in Supabase → SQL Editor → New query → Run).
-- Logist link that can be replaced: status.html?s=<code>. After "нове посилання" the old link stops working.
-- Old links (status.html?u=<account id>) keep working until you create the first new link.

alter table public.status add column if not exists share_token text unique;

create or replace function public.get_status(u uuid) returns jsonb
  language sql stable security definer set search_path = public as
  $$ select state from public.status where user_id = u and share_token is null $$;

create or replace function public.get_status_by_token(t text) returns jsonb
  language sql stable security definer set search_path = public as
  $$ select state from public.status where share_token = t and t is not null and length(t) >= 20 $$;

create or replace function public.new_share_token() returns text
  language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  t := replace(gen_random_uuid()::text, '-', '') || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  update public.status set share_token = t where user_id = auth.uid();
  if not found then raise exception 'no_status'; end if;
  return t;
end $$;

revoke all on function public.get_status(uuid) from public;
revoke all on function public.get_status_by_token(text) from public;
revoke all on function public.new_share_token() from public, anon;
grant execute on function public.get_status(uuid) to anon, authenticated;
grant execute on function public.get_status_by_token(text) to anon, authenticated;
grant execute on function public.new_share_token() to authenticated;
