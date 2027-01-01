-- F-06: codes came from Math.random on the phone, six digits, with unlimited tries.
alter table public.invites add column expires_at timestamptz not null default now() + interval '48 hours';
delete from public.invites where used_by is null;

create table public.invite_failures (
  user_id uuid not null,
  at timestamptz not null default now()
);
create index on public.invite_failures (user_id, at);
alter table public.invite_failures enable row level security;
revoke all on public.invite_failures from anon, authenticated;

drop policy "manager makes invites" on public.invites;
revoke insert, update, delete on public.invites from anon, authenticated;

create function public.create_invite(p_role text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(12);
  code text := '';
begin
  if public.my_role() is distinct from 'manager' then
    raise exception 'managers only';
  end if;
  for i in 0..11 loop
    -- 256 is a multiple of 32, so every symbol is equally likely
    code := code || substr(alphabet, get_byte(bytes, i) % 32 + 1, 1);
  end loop;
  insert into public.invites (code, agency_id, role, created_by)
  values (code, public.my_agency(), p_role, auth.uid());
  return code;
end $$;

create or replace function public.redeem_invite(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare inv public.invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'sign in first';
  end if;
  -- one attempt at a time per account, so parallel requests cannot slip past the count
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  if (select count(*) from public.invite_failures
      where user_id = auth.uid() and at > now() - interval '15 minutes') >= 5 then
    raise exception 'too many attempts, try again later';
  end if;
  select * into inv from public.invites
    where code = upper(p_code) and used_by is null and expires_at > now() for update;
  if not found then
    -- returned, not raised: an exception would roll this row back
    insert into public.invite_failures (user_id) values (auth.uid());
    return false;
  end if;
  update public.profiles set agency_id = inv.agency_id, role = inv.role where id = auth.uid();
  update public.invites set used_by = auth.uid() where code = inv.code;
  return true;
end $$;

revoke execute on function public.create_invite(text) from public, anon;
grant execute on function public.create_invite(text) to authenticated;
