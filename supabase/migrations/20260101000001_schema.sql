create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'free' check (plan in ('free', 'pro'))
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  agency_id uuid references public.agencies (id),
  role text check (role in ('manager', 'carer', 'client')),
  full_name text not null default ''
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  user_id uuid references public.profiles (id),
  display_name text not null,
  address text not null
);

-- how a carer gets into the home
create table public.client_access (
  client_id uuid primary key references public.clients (id) on delete cascade,
  door_code text not null,
  contact_name text not null,
  contact_phone text not null
);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  client_id uuid not null references public.clients (id) on delete cascade,
  carer_id uuid references public.profiles (id),
  starts_at timestamptz not null,
  status text not null default 'planned' check (status in ('planned', 'done'))
);

create table public.visit_notes (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.visits (id) on delete cascade,
  author_id uuid not null references public.profiles (id),
  body text not null,
  photo_path text,
  created_at timestamptz not null default now()
);

create table public.invites (
  code text primary key,
  agency_id uuid not null references public.agencies (id),
  role text not null check (role in ('carer', 'client')),
  created_by uuid not null references public.profiles (id),
  used_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
