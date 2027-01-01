-- F-14: a care note's date and photo were whatever the caller sent: a carer
-- could back-date a note to make it look like the visit happened on time,
-- or attach another visit's photo to their own note. The record's date and
-- its own photo are no longer the caller's to set.
create function public.set_note_fields() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  if new.photo_path is not null and split_part(new.photo_path, '/', 1) <> new.visit_id::text then
    raise exception 'a note''s photo must belong to its own visit';
  end if;
  return new;
end $$;

create trigger set_note_fields_before_insert
  before insert on public.visit_notes
  for each row execute function public.set_note_fields();
