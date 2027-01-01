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

// Reads the confirmation mail Mailpit caught for this address and visits the
// link in it, the same as a person clicking it, so a brand new signup
// finishes email confirmation before the test signs in. On a build where
// email confirmation is not turned on at all (the vulnerable build, before
// the F-10 fix), there is no local mail server to read and nothing to
// confirm, so this does nothing.
export async function confirmSignup(mailUrl, email) {
  if (!mailUrl) return;
  for (let tries = 0; tries < 30; tries++) {
    const list = await fetch(`${mailUrl}/api/v1/search?query=to:${encodeURIComponent(email)}`).then((r) => r.json());
    const found = list.messages?.[0];
    if (found) {
      const msg = await fetch(`${mailUrl}/api/v1/message/${found.ID}`).then((r) => r.json());
      const link = msg.Text.match(/http:\S+\/auth\/v1\/verify\?\S+/)?.[0];
      if (!link) throw new Error(`no confirmation link in mail to ${email}`);
      const res = await fetch(link, { redirect: 'manual' });
      if (res.status >= 400) throw new Error(`confirming ${email} failed: ${res.status}`);
      return;
    }
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error(`no confirmation mail arrived for ${email}`);
}

// Keys and tokens are cut short everywhere they are printed or saved.
export const redact = (s) =>
  String(s).replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, (t) => `${t.slice(0, 12)}...[cut]`);
