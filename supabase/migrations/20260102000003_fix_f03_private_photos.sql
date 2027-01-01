-- F-03: the bucket was public and anyone could list and upload.
update storage.buckets
set public = false, file_size_limit = 10485760, allowed_mime_types = array['image/jpeg', 'image/png']
where id = 'visit-photos';

drop policy "anyone can view photos" on storage.objects;
drop policy "staff upload photos" on storage.objects;

-- Files are stored as <visit id>/<name>.
create function public.can_see_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.visits v
    where v.id::text = split_part(p_name, '/', 1) and public.can_see_visit(v.id))
$$;

create policy "involved people view photos" on storage.objects
  for select to authenticated using (bucket_id = 'visit-photos' and public.can_see_photo(name));
create policy "staff on the visit upload photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'visit-photos' and public.my_role() in ('carer', 'manager') and public.can_see_photo(name));
