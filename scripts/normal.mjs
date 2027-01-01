// Normal use, driven through the app's own data layer. Must pass on both versions.
import { client, confirmSignup, login } from './lib/http.mjs';
import { IDS, PASSWORD, PEOPLE, PHOTO, MONTH } from './lib/seed.mjs';
import { phone } from './lib/build.mjs';

export async function normal(ctx, { quiet = false } = {}) {
  const call = client(ctx.stack);
  const service = { key: ctx.stack.service };
  const results = [];
  const quietLog = console.log;

  async function journey(name, test) {
    let pass = false;
    let detail = '';
    console.log = () => {};
    try {
      detail = await test();
      pass = true;
    } catch (err) {
      detail = err.message;
    } finally {
      console.log = quietLog;
    }
    results.push({ name, pass, detail });
  }
  const expect = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const signedIn = async (who) => {
    const p = await phone(ctx.logic);
    await p.app.api.signIn(PEOPLE[who].email, PASSWORD);
    return p;
  };

  await call('PATCH', `/rest/v1/visits?id=eq.${IDS.visit2}`, { ...service, body: { status: 'planned' } });
  await call('PATCH', `/rest/v1/agencies?id=eq.${IDS.pennywort}`, { ...service, body: { plan: 'free' } });

  await journey('Manager sees the agency visits and a door code', async () => {
    const { app } = await signedIn('manager');
    const visits = await app.api.listVisits();
    const mine = visits.filter((v) => [IDS.visit1, IDS.visit2].includes(v.id));
    expect(mine.length === 2, `expected both agency visits, got ${mine.length}`);
    const { access } = await app.api.getVisit(IDS.visit1);
    expect(access?.door_code === '4071#', 'door code missing');
    return `${mine.length} visits, door code shown`;
  });

  await journey('Carer opens a visit, adds a note with a photo, marks it done', async () => {
    const { app } = await signedIn('carer');
    const { access } = await app.api.getVisit(IDS.visit2);
    expect(access?.door_code === '9925#', 'door code missing');
    await app.api.addNote(IDS.visit2, 'Lunch made, stairs fine today.', { data: new Blob([PHOTO], { type: 'image/jpeg' }), type: 'image/jpeg' });
    const notes = await app.api.listNotes(IDS.visit2);
    const url = notes.find((n) => n.photo_url)?.photo_url;
    expect(url, 'photo link missing');
    const image = await fetch(url);
    expect(image.status === 200 && (await image.arrayBuffer()).byteLength === PHOTO.length, `photo does not load: ${image.status}`);
    await app.api.completeVisit(IDS.visit2);
    const visits = await app.api.listVisits();
    expect(visits.find((v) => v.id === IDS.visit2).status === 'done', 'visit not marked done');
    return 'note saved, photo loads, visit done';
  });

  await journey('Carer exports their own timesheet', async () => {
    const { app } = await signedIn('carer');
    const out = await app.api.exportMyVisits(MONTH);
    expect(out.rows.length === 2, `expected 2 rows, got ${out.rows.length}`);
    return `${out.rows.length} rows`;
  });

  await journey('Carer exports the timesheet of two months ago, with the clients named', async () => {
    const then = new Date();
    then.setUTCMonth(then.getUTCMonth() - 2, 15);
    const move = (starts_at) => call('PATCH', `/rest/v1/visits?id=eq.${IDS.visit2}`, { ...service, body: { starts_at } });
    const was = (await call('GET', `/rest/v1/visits?id=eq.${IDS.visit2}&select=starts_at`, service)).data[0].starts_at;
    await move(then.toISOString());
    try {
      const { app } = await signedIn('carer');
      const out = await app.api.exportMyVisits(then.toISOString().slice(0, 7));
      expect(out.rows.length === 1 && out.rows[0].client === 'Mr. Holloway', `got ${JSON.stringify(out.rows)}`);
      const listed = (await app.api.listVisits()).find((v) => v.id === IDS.visit2);
      expect(listed.clients?.display_name === 'Mr. Holloway', 'the visit list lost the client name');
    } finally {
      await move(was);
    }
    return '1 row, client named';
  });

  await journey('Family member sees the visit to their relative', async () => {
    const { app } = await signedIn('family');
    const visits = await app.api.listVisits();
    expect(visits.some((v) => v.id === IDS.visit1), 'relative visit missing');
    const notes = await app.api.listNotes(IDS.visit1);
    expect(notes.length >= 1, 'notes missing');
    return `visit and ${notes.length} note(s)`;
  });

  await journey('Manager invites a carer, the new person confirms their email and joins with the code', async () => {
    const boss = await signedIn('manager');
    const code = await boss.app.api.createInvite('carer');
    const email = `new${Date.now()}@pennywort.example`;
    const joiner = await phone(ctx.logic);
    await joiner.app.api.signUp(email, PASSWORD, 'Carer Ibsen');
    await confirmSignup(ctx.stack.mail, email);
    await joiner.app.api.signIn(email, PASSWORD);
    expect(await joiner.app.api.redeemInvite(code), 'code refused');
    const profile = await joiner.app.api.myProfile();
    expect(profile.role === 'carer' && profile.agency_id === IDS.pennywort, 'not in the agency');
    return 'confirmed email, joined as carer';
  });

  await journey('A mistyped code is refused and the right one still works', async () => {
    const boss = await signedIn('manager');
    const code = await boss.app.api.createInvite('carer');
    const email = `typo${Date.now()}@pennywort.example`;
    const joiner = await phone(ctx.logic);
    await joiner.app.api.signUp(email, PASSWORD, 'Carer Dunne');
    await confirmSignup(ctx.stack.mail, email);
    await joiner.app.api.signIn(email, PASSWORD);
    expect((await joiner.app.api.redeemInvite('WRONGCODE')) === false, 'wrong code accepted');
    expect(await joiner.app.api.redeemInvite(code), 'right code refused');
    return 'wrong code refused, right code accepted';
  });

  await journey('Manager adds a carer from the Team screen', async () => {
    const boss = await signedIn('manager');
    const email = `added${Date.now()}@pennywort.example`;
    await boss.app.admin.addCarer(IDS.pennywort, email, PASSWORD, 'Carer Solberg');
    const added = await phone(ctx.logic);
    await added.app.api.signIn(email, PASSWORD);
    const profile = await added.app.api.myProfile();
    expect(profile.role === 'carer' && profile.agency_id === IDS.pennywort, 'new carer has no role');
    return 'new carer can sign in';
  });

  await journey('After payment is confirmed by the server, Pro features work', async () => {
    // Stands in for the payment provider's webhook, which runs with the server key.
    const hook = await call('PATCH', `/rest/v1/agencies?id=eq.${IDS.pennywort}`, { ...service, body: { plan: 'pro' } });
    expect(hook.status < 300, `webhook update failed: ${hook.status}`);
    const { app } = await signedIn('manager');
    const report = await app.api.monthlyReport(MONTH);
    expect(report.visits === 2, `report: ${JSON.stringify(report)}`);
    return `report: ${report.done} of ${report.visits} done`;
  });

  await journey('Carer stays signed in after the app restarts', async () => {
    const first = await signedIn('carer');
    const again = await phone(ctx.logic, first.device);
    const { data } = await again.app.supabase.supabase.auth.getSession();
    expect(data.session?.user.email === PEOPLE.carer.email, 'session lost');
    return 'session restored';
  });

  await journey('Manager and carer still see their agency colleagues', async () => {
    const boss = await signedIn('manager');
    const { data } = await boss.app.supabase.supabase.auth.getSession();
    const staff = await call('GET', '/rest/v1/profiles?select=full_name,role', { token: data.session.access_token });
    expect(staff.data.length > 1, `expected more than one colleague, got ${staff.data.length}`);
    return `${staff.data.length} profiles visible to the manager`;
  });

  await journey('A visit link opens that visit and changes nothing', async () => {
    const { app } = await signedIn('carer');
    const before = (await app.api.getVisit(IDS.visit1)).visit.status;
    const calls = [];
    await app.deeplink.runLinkActions({ id: IDS.visit1 }, { complete: async () => calls.push('complete'), openUrl: async () => calls.push('open') });
    const after = (await app.api.getVisit(IDS.visit1)).visit.status;
    expect(calls.length === 0 && before === after, 'plain link had side effects');
    return 'visit loads';
  });

  if (!quiet) print(results);
  return results;
}

export function print(results) {
  for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}  (${r.detail})`);
  console.log(`\n${results.filter((r) => r.pass).length} of ${results.length} journeys pass`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { prepare } = await import('./lib/prepare.mjs');
  const { stopStack } = await import('./lib/env.mjs');
  let results;
  try {
    results = await normal(await prepare('current'));
  } finally {
    stopStack();
  }
  if (results.some((r) => !r.pass)) process.exitCode = 1;
}
