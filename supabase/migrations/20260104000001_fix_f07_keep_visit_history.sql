-- F-07, second part. The 14 day limit sat in can_see_client(), which also guards the
-- clients table, so older visits lost their client's name and last month's timesheet
-- failed. Who the client is follows the visits a carer made. The way into the home
-- follows the 14 days.
create or replace function public.can_see_client(p_client uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.clients c
    where c.id = p_client and (
      c.user_id = auth.uid()
      or (c.agency_id = public.my_agency() and public.my_role() = 'manager')
      or (c.agency_id = public.my_agency() and public.my_role() = 'carer' and exists (
            select 1 from public.visits v where v.client_id = c.id and v.carer_id = auth.uid()))
    ))
$$;

create function public.can_enter_home(p_client uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_see_client(p_client) and (
    public.my_role() <> 'carer'
    or exists (
      select 1 from public.visits v
      where v.client_id = p_client and v.carer_id = auth.uid()
        and v.starts_at > now() - interval '14 days'))
$$;

drop policy "people who visit this home read its access details" on public.client_access;
create policy "people who visit this home now read its access details" on public.client_access
  for select to authenticated using (public.can_enter_home(client_id));
