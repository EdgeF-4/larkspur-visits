create function public.redeem_invite(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare inv public.invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'sign in first';
  end if;
  select * into inv from public.invites where code = p_code and used_by is null for update;
  if not found then
    return false;
  end if;
  update public.profiles set agency_id = inv.agency_id, role = inv.role where id = auth.uid();
  update public.invites set used_by = auth.uid() where code = inv.code;
  return true;
end $$;

-- Pro plan feature
create function public.monthly_report(p_month text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'manager' then
    raise exception 'managers only';
  end if;
  if not exists (select 1 from public.agencies where id = public.my_agency() and plan = 'pro') then
    raise exception 'the monthly report needs the Pro plan';
  end if;
  return (
    select json_build_object('visits', count(*), 'done', count(*) filter (where status = 'done'))
    from public.visits
    where agency_id = public.my_agency() and to_char(starts_at, 'YYYY-MM') = p_month);
end $$;

insert into storage.buckets (id, name, public) values ('visit-photos', 'visit-photos', true);

create policy "staff upload photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'visit-photos');
create policy "anyone can view photos" on storage.objects
  for select using (bucket_id = 'visit-photos');
