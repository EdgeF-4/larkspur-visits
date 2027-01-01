export function client(stack) {
  // key: the apikey header. token: the Authorization bearer (defaults to the key).
  return async function call(method, route, { key = stack.anon, token, body, headers = {}, bare = false } = {}) {
    const auth = bare ? {} : { apikey: key, authorization: `Bearer ${token ?? key}` };
    const raw = body instanceof Uint8Array;
    const res = await fetch(stack.url + route, {
      method,
      headers: { ...auth, ...(body && !raw ? { 'content-type': 'application/json' } : {}), ...headers },
      body: body ? (raw ? body : JSON.stringify(body)) : undefined,
    });
    const text = await res.text();
    let data = text;
    try {
      data = JSON.parse(text);
    } catch {}
    return { status: res.status, data, text, type: res.headers.get('content-type') };
  };
}

export async function login(call, email, password) {
  const res = await call('POST', '/auth/v1/token?grant_type=password', { body: { email, password } });
  if (res.status !== 200) throw new Error(`login ${email}: ${res.status} ${res.text}`);
  return { token: res.data.access_token, id: res.data.user.id };
}

// Keys and tokens are cut short everywhere they are printed or saved.
export const redact = (s) =>
  String(s).replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, (t) => `${t.slice(0, 12)}...[cut]`);
