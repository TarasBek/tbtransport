-- «Свої на трасі»: власник вийшов – власником стає той, хто в групі найдовше; вийшов останній – група видаляється.
-- Запустити один раз після mutual.sql: Supabase → SQL Editor → New query → вставити все → Run. Можна повторно.

-- якщо акаунт власника видалять, група не зникає разом із ним
alter table public.tb_groups alter column owner drop not null;
alter table public.tb_groups drop constraint if exists tb_groups_owner_fkey;
alter table public.tb_groups add constraint tb_groups_owner_fkey foreign key (owner) references auth.users(id) on delete set null;

create or replace function public.tb_member_left() returns trigger
language plpgsql security definer set search_path = public as $$
declare g tb_groups; n uuid;
begin
  select * into g from tb_groups where id = old.group_id for update; -- двоє виходять одночасно: по черзі
  if not found then return null; end if; -- видаляють саму групу
  select user_id into n from tb_group_members where group_id = g.id order by joined_at, user_id limit 1;
  if n is null then delete from tb_groups where id = g.id;
  elsif g.owner is null or g.owner = old.user_id then update tb_groups set owner = n where id = g.id;
  end if;
  return null;
end $$;
revoke all on function public.tb_member_left() from public, anon, authenticated;
drop trigger if exists tb_member_left on public.tb_group_members;
create trigger tb_member_left after delete on public.tb_group_members for each row execute function public.tb_member_left();

-- групи, з яких власник уже вийшов раніше, і порожні групи
delete from public.tb_groups g where not exists (select 1 from public.tb_group_members m where m.group_id = g.id);
update public.tb_groups g set owner = (select m.user_id from public.tb_group_members m where m.group_id = g.id order by m.joined_at, m.user_id limit 1)
  where g.owner is null or not exists (select 1 from public.tb_group_members m where m.group_id = g.id and m.user_id = g.owner);
