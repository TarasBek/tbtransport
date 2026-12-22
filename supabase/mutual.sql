-- «Свої на трасі»: взаємно. Місце друзів бачить лише той, хто ділиться своїм (оновлював його за останню добу).
-- Запустити один раз після convoy.sql: Supabase → SQL Editor → New query → вставити все → Run. Можна повторно.
create or replace function public.tb_shares() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from tb_locations where user_id = auth.uid() and updated_at > now() - interval '24 hours')
$$;
revoke all on function public.tb_shares() from public, anon;
grant execute on function public.tb_shares() to authenticated;
drop policy if exists "loc read mates" on public.tb_locations;
create policy "loc read mates" on public.tb_locations for select to authenticated
  using (user_id = auth.uid() or (public.tb_is_mate(user_id) and public.tb_shares()));

-- власник може видалити свою групу (разом зі списком учасників)
drop policy if exists "groups owner delete" on public.tb_groups;
create policy "groups owner delete" on public.tb_groups for delete to authenticated using (owner = auth.uid());
