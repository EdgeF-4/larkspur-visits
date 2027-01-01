// Creating a login needs the service key, so it happens here, on the server.
// The caller must be a manager, and can only add carers to their own agency.
const url = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

const asService = { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const authorization = req.headers.get('authorization') ?? '';
  const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anonKey, authorization } });
  if (!who.ok) return reply({ error: 'sign in first' }, 401);
  const callerId = (await who.json()).id;

  const found = await fetch(`${url}/rest/v1/profiles?id=eq.${callerId}&select=role,agency_id`, { headers: asService });
  const [caller] = await found.json();
  if (caller?.role !== 'manager' || !caller.agency_id) return reply({ error: 'managers only' }, 403);

  const { email, password, fullName } = await req.json();
  if (typeof email !== 'string' || typeof password !== 'string' || password.length < 10) {
    return reply({ error: 'an email and a password of 10 characters or more are required' }, 400);
  }
  const created = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: asService,
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: String(fullName ?? '') } }),
  });
  if (!created.ok) return reply({ error: 'could not create the account' }, 400);
  const { id } = await created.json();

  const updated = await fetch(`${url}/rest/v1/profiles?id=eq.${id}`, {
    method: 'PATCH',
    headers: asService,
    body: JSON.stringify({ agency_id: caller.agency_id, role: 'carer' }),
  });
  if (!updated.ok) return reply({ error: 'could not set the role' }, 500);
  return reply({ id });
});
