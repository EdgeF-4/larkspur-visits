-- F-07: a carer kept door-code access to a client forever, through any visit
-- ever assigned to them, including one long finished. Scope a carer's access
-- to a client's door code and emergency contact to a visit that is still
-- upcoming, or was completed in the last 14 days, not the whole history.
create or replace function public.can_see_client(p_client uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.clients c
    where c.id = p_client and (
      c.user_id = auth.uid()
      or (c.agency_id = public.my_agency() and public.my_role() = 'manager')
      or (c.agency_id = public.my_agency() and public.my_role() = 'carer' and exists (
            select 1 from public.visits v
            where v.client_id = c.id and v.carer_id = auth.uid()
              and v.starts_at > now() - interval '14 days'))
    ))
$$;
