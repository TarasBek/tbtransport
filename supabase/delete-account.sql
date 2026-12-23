-- «Видалити акаунт» (Google Play requires in-app account deletion).
-- Deletes the signed-in user. Almost every table references auth.users with ON DELETE CASCADE
-- (docs, status, push_tokens, groups membership, locations, loads posted, bids, ratings, …);
-- ideas (feedback) only SET NULL there, so they are removed here explicitly because they hold the e-mail.
-- Shared things stay without an owner: garages.created_by, tb_groups.owner, tb_loads.driver_id (the dispatcher's record).
-- Files in Storage are removed by the app before this call (sb.storage 'assets', folder = user id).
create or replace function public.tb_delete_me()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  delete from public.feedback where user_id = uid;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.tb_delete_me() from public, anon;
grant execute on function public.tb_delete_me() to authenticated;
