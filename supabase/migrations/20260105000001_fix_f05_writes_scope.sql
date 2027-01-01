-- F-05, second part. can_see_visit() also says yes to a client's own family. Someone who is
-- that family and a carer at another agency could therefore write notes and add photos on a
-- visit their agency has nothing to do with. Writing needs the visit's own agency.
create function public.can_write_visit(p_visit uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.my_role() in ('carer', 'manager') and public.can_see_visit(p_visit) and exists (
    select 1 from public.visits v where v.id = p_visit and v.agency_id = public.my_agency())
$$;

drop policy "staff add notes" on public.visit_notes;
create policy "staff of the visit's agency add notes" on public.visit_notes
  for insert to authenticated
  with check (author_id = auth.uid() and public.can_write_visit(visit_id));

drop policy "staff on the visit upload photos" on storage.objects;
create policy "staff of the visit's agency upload photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'visit-photos' and exists (
    select 1 from public.visits v where v.id::text = split_part(name, '/', 1) and public.can_write_visit(v.id)));
