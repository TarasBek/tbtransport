-- TB Transport – one-time fix (run once in Supabase → SQL Editor → New query → Run).
-- Before: anyone with the public app key could list the status pages of ALL accounts.
-- After: a logist's link still opens that one status page; listing everyone's is no longer possible.

drop policy if exists "status public read" on public.status;
drop policy if exists "status own read" on public.status;
create policy "status own read" on public.status for select to authenticated using (user_id = auth.uid());

create or replace function public.get_status(u uuid) returns jsonb
  language sql stable security definer set search_path = public as
  $$ select state from public.status where user_id = u $$;
revoke all on function public.get_status(uuid) from public;
grant execute on function public.get_status(uuid) to anon, authenticated;
