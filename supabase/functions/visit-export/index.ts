// Returns one carer's visits for a month, for their timesheet.
const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  // Who is asking comes from their signed token, never from the request body.
  const authorization = req.headers.get('authorization') ?? '';
  const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anonKey, authorization } });
  if (!who.ok) return reply({ error: 'sign in first' }, 401);
  const userId = (await who.json()).id;
  const { month } = await req.json();
  if (!/^\d{4}-\d{2}$/.test(month ?? '')) return reply({ error: 'month is required' }, 400);
  const from = new Date(`${month}-01T00:00:00Z`);
  const to = new Date(from);
  to.setUTCMonth(to.getUTCMonth() + 1);
  // Run as the caller, not the service key: row level security then limits
  // this to visits the caller's own account may see, by its current agency
  // and role, not just a carer_id match. A carer who has moved agencies, or
  // whose account has been removed, gets nothing for the old agency's visits.
  const query =
    `${url}/rest/v1/visits?select=starts_at,clients(display_name,address),visit_notes(body)` +
    `&carer_id=eq.${userId}&starts_at=gte.${from.toISOString()}&starts_at=lt.${to.toISOString()}&order=starts_at`;
  const res = await fetch(query, { headers: { apikey: anonKey, authorization } });
  if (!res.ok) return reply({ error: 'export failed' }, 500);
  const rows = (await res.json()).map((v: any) => ({
    starts_at: v.starts_at,
    client: v.clients.display_name,
    address: v.clients.address,
    notes: v.visit_notes.map((n: any) => n.body),
  }));
  return reply({ rows });
});
