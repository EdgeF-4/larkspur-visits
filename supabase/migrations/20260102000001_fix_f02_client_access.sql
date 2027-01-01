-- F-02: this table had no row level security at all.
create function public.can_see_client(p_client uuid) returns boolean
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

alter table public.client_access enable row level security;
revoke all on public.client_access from anon;

create policy "people who visit this home read its access details" on public.client_access
  for select to authenticated using (public.can_see_client(client_id));
create policy "manager keeps access details" on public.client_access
  for all to authenticated
  using (public.my_role() = 'manager' and public.can_see_client(client_id))
  with check (public.my_role() = 'manager' and public.can_see_client(client_id));
