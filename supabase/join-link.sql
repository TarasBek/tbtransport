-- «Свої на трасі»: запрошення посиланням (спершу назва групи, потім «Долучитися») і кнопка WhatsApp.
-- Запустити один раз після live-group.sql: Supabase → SQL Editor → New query → вставити все → Run. Можна повторно.

-- що це за група, ще до вступу. Лише для тих, хто має код; учасників і місць не показує
create or replace function public.tb_group_peek(p_code text) returns json
language plpgsql stable security definer set search_path = public as $$
declare g tb_groups; c text := upper(trim(p_code));
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into g from tb_groups where code = c;
  if exists (select 1 from tb_bans where user_id = auth.uid() and (group_id = g.id or code = c)) then return json_build_object('banned', true); end if;
  if g.id is null then return null; end if;
  return json_build_object('id', g.id, 'name', g.name, 'member', exists (select 1 from tb_group_members where group_id = g.id and user_id = auth.uid()));
end $$;
revoke all on function public.tb_group_peek(text) from public, anon;
grant execute on function public.tb_group_peek(text) to authenticated;

-- номер WhatsApp: людина вписує його сама; бачать лише ті, хто з нею в одній групі
create table if not exists public.tb_contacts (
  user_id uuid primary key references auth.users on delete cascade,
  phone text not null check (phone ~ '^[1-9][0-9]{7,14}$')
);
alter table public.tb_contacts enable row level security;
drop policy if exists "contacts read mates" on public.tb_contacts;
create policy "contacts read mates" on public.tb_contacts for select using (user_id = auth.uid() or public.tb_is_mate(user_id));
drop policy if exists "contacts own write" on public.tb_contacts;
create policy "contacts own write" on public.tb_contacts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.tb_contacts from anon;
grant select, insert, update, delete on public.tb_contacts to authenticated;

-- перемикач «Стою / В дорозі»: людина сама вибрала «В дорозі» (діє 2 години, далі вирішує GPS)
alter table public.tb_locations add column if not exists road_until timestamptz;
