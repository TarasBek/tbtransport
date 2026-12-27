-- Diesel prices of the filling stations (functions/fuel-prices): one line per country, renewed when older than an hour.
-- Only the function (service_role) uses it; public prices, nothing about users.
create table if not exists public.tb_fuel (
  cc text primary key,
  at timestamptz not null default now(),
  data jsonb not null
);
alter table public.tb_fuel enable row level security;
revoke all on public.tb_fuel from anon, authenticated;
grant select, insert, update on public.tb_fuel to service_role;
