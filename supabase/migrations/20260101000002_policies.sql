create function public.my_agency() returns uuid
language sql stable security definer set search_path = '' as
$$ select agency_id from public.profiles where id = auth.uid() $$;

create function public.my_role() returns text
language sql stable security definer set search_path = '' as
$$ select role from public.profiles where id = auth.uid() $$;

alter table public.agencies enable row level security;
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.visits enable row level security;
alter table public.visit_notes enable row level security;
alter table public.invites enable row level security;

create policy "see own agency" on public.agencies
  for select to authenticated using (id = public.my_agency());
create policy "manager edits agency" on public.agencies
  for update to authenticated
  using (id = public.my_agency() and public.my_role() = 'manager');

create policy "see colleagues" on public.profiles
  for select to authenticated using (id = auth.uid() or agency_id = public.my_agency());
create policy "edit own name" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from anon, authenticated;
grant update (full_name) on public.profiles to authenticated;

create policy "signed in users read clients" on public.clients
  for select to authenticated using (auth.uid() is not null);
create policy "signed in users read visits" on public.visits
  for select to authenticated using (auth.uid() is not null);
create policy "carer updates own visit" on public.visits
  for update to authenticated using (carer_id = auth.uid());
create policy "signed in users read notes" on public.visit_notes
  for select to authenticated using (auth.uid() is not null);
create policy "staff add notes" on public.visit_notes
  for insert to authenticated
  with check (author_id = auth.uid() and exists (
    select 1 from public.visits v
    where v.id = visit_id and v.agency_id = public.my_agency() and public.my_role() in ('carer', 'manager')));

create policy "manager makes invites" on public.invites
  for insert to authenticated
  with check (agency_id = public.my_agency() and public.my_role() = 'manager' and created_by = auth.uid());
create policy "manager sees invites" on public.invites
  for select to authenticated
  using (agency_id = public.my_agency() and public.my_role() = 'manager');
