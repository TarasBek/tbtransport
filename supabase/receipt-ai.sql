-- Receipts read by AI (functions/read-receipt): how many a day, so nobody can run up the owner's bill.
-- Only the function (service_role) may use it; no access from the app.
create table if not exists public.tb_ai_use (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default current_date,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.tb_ai_use enable row level security;
revoke all on public.tb_ai_use from anon, authenticated;

-- counts one receipt; false when today's limit (of the user, or of everybody together) is reached
create or replace function public.tb_ai_take(p_user uuid, p_max int, p_max_all int) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if (select coalesce(sum(n), 0) from tb_ai_use where day = current_date) >= p_max_all then return false; end if;
  insert into tb_ai_use as u (user_id, day, n) values (p_user, current_date, 1)
    on conflict (user_id, day) do update set n = u.n + 1 where u.n < p_max;
  return found;
end $$;
revoke all on function public.tb_ai_take(uuid, int, int) from public, anon, authenticated;
grant execute on function public.tb_ai_take(uuid, int, int) to service_role;
