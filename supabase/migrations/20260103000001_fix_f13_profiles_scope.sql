-- F-13: a client (or family) account could list every colleague in the
-- agency, not just the people on their own visits. Only manager and carer
-- accounts need the agency roster; a client account sees only its own row.
drop policy "see colleagues" on public.profiles;

create policy "staff see colleagues, clients see only themselves" on public.profiles
  for select to authenticated using (
    id = auth.uid()
    or (agency_id = public.my_agency() and public.my_role() in ('manager', 'carer'))
  );
