-- TB Transport – «new version» push: which app version each phone has (run once in Supabase → SQL Editor → Run).
alter table public.push_tokens add column if not exists app_build int;
grant select, delete on public.push_tokens to service_role;
