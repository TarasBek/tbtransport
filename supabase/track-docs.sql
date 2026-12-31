-- Parcels with documents that are followed for the drivers (functions/track-docs). Only the function may use the table;
-- what the driver sees is in his own list docs «sendungen».
create table if not exists public.tb_parcels (
  user_id uuid not null references auth.users on delete cascade,
  num text not null,
  bill text not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  checked_at timestamptz not null default now(),
  primary key (user_id, num)
);
alter table public.tb_parcels enable row level security;
revoke all on public.tb_parcels from anon, authenticated;
grant all on public.tb_parcels to service_role;
grant insert, update on public.docs to service_role; -- the function writes the state into «sendungen»

-- parcels to look at now; marks them, so two calls at once never get the same one. After 60 days nobody waits any more.
create or replace function public.tb_parcels_due() returns table (user_id uuid, num text, bill text)
language sql volatile security definer set search_path = public as $$
  update tb_parcels p set checked_at = now()
  where not p.done and p.created_at > now() - interval '60 days' and p.checked_at < now() - interval '25 minutes'
  returning p.user_id, p.num, p.bill
$$;
revoke all on function public.tb_parcels_due() from public, anon, authenticated;
grant execute on function public.tb_parcels_due() to service_role;

-- every 30 minutes, and only when there is something to look at
do $$ begin
  perform cron.unschedule('tb-parcels') where exists (select 1 from cron.job where jobname = 'tb-parcels');
  perform cron.schedule('tb-parcels', '*/30 * * * *', $c$
    select net.http_post(url := 'https://uftcnjfqkazlertwsrfx.supabase.co/functions/v1/track-docs', body := '{"cron":true}'::jsonb)
    where exists (select 1 from public.tb_parcels where not done and created_at > now() - interval '60 days')
  $c$);
end $$;
