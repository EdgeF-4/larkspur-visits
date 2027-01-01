// Returns one carer's visits for a month, for their timesheet.
const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const { userId, month } = await req.json();
  if (!/^[0-9a-f-]{36}$/.test(userId ?? '') || !/^\d{4}-\d{2}$/.test(month ?? '')) {
    return reply({ error: 'userId and month are required' }, 400);
  }
  const from = new Date(`${month}-01T00:00:00Z`);
  const to = new Date(from);
  to.setUTCMonth(to.getUTCMonth() + 1);
  const query =
    `${url}/rest/v1/visits?select=starts_at,clients(display_name,address),visit_notes(body)` +
    `&carer_id=eq.${userId}&starts_at=gte.${from.toISOString()}&starts_at=lt.${to.toISOString()}&order=starts_at`;
  const res = await fetch(query, { headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}` } });
  if (!res.ok) return reply({ error: 'export failed' }, 500);
  const rows = (await res.json()).map((v: any) => ({
    starts_at: v.starts_at,
    client: v.clients.display_name,
    address: v.clients.address,
    notes: v.visit_notes.map((n: any) => n.body),
  }));
  return reply({ rows });
});
