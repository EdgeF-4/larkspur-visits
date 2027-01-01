-- F-05: "signed in" is not a permission. Scope every read to the people involved.
create function public.can_see_visit(p_visit uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.visits v join public.clients c on c.id = v.client_id
    where v.id = p_visit and (
      c.user_id = auth.uid()
      or (v.agency_id = public.my_agency() and public.my_role() = 'manager')
      or (v.agency_id = public.my_agency() and public.my_role() = 'carer' and v.carer_id = auth.uid())
    ))
$$;

drop policy "signed in users read clients" on public.clients;
drop policy "signed in users read visits" on public.visits;
drop policy "signed in users read notes" on public.visit_notes;
drop policy "staff add notes" on public.visit_notes;

create policy "involved people read clients" on public.clients
  for select to authenticated using (public.can_see_client(id));
create policy "involved people read visits" on public.visits
  for select to authenticated using (public.can_see_visit(id));
create policy "involved people read notes" on public.visit_notes
  for select to authenticated using (public.can_see_visit(visit_id));
create policy "staff add notes" on public.visit_notes
  for insert to authenticated
  with check (author_id = auth.uid() and public.my_role() in ('carer', 'manager') and public.can_see_visit(visit_id));

-- Access now follows the visit row, so a carer may change its status and nothing else.
revoke insert, update, delete on public.visits from anon, authenticated;
grant update (status) on public.visits to authenticated;
