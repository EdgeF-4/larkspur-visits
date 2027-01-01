-- F-12: a manager could write the plan column. Only the payment webhook,
-- which uses the server key, may change it now.
revoke insert, update, delete on public.agencies from anon, authenticated;
grant update (name) on public.agencies to authenticated;
