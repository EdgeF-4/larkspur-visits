// Invented agencies, people, homes and codes.
import fs from 'node:fs';
import { client } from './http.mjs';

export const PASSWORD = 'Larkspur-demo-1';
const id = (group, n) => `${group}0000000-0000-4000-8000-00000000000${n}`;

export const IDS = {
  pennywort: id('a', 1),
  bramble: id('a', 2),
  client1: id('c', 1),
  client2: id('c', 2),
  client3: id('c', 3),
  visit1: id('d', 1),
  visit2: id('d', 2),
  visit3: id('d', 3),
};

export const PEOPLE = {
  manager: { email: 'manager@pennywort.example', name: 'Manager Okafor', role: 'manager', agency: IDS.pennywort },
  carer: { email: 'carer@pennywort.example', name: 'Carer Quill', role: 'carer', agency: IDS.pennywort },
  family: { email: 'family@pennywort.example', name: 'Family of Mrs. Adeyemi', role: 'client', agency: IDS.pennywort },
  otherManager: { email: 'manager@bramblefold.example', name: 'Manager Lindqvist', role: 'manager', agency: IDS.bramble },
  otherCarer: { email: 'carer@bramblefold.example', name: 'Carer Moss', role: 'carer', agency: IDS.bramble },
};

export const PHOTO = fs.readFileSync(new URL('../../test/demo-photo.jpg', import.meta.url));

export const MONTH = new Date().toISOString().slice(0, 7);

export async function seed(stack) {
  const call = client(stack);
  const admin = { key: stack.service };
  const must = async (method, route, opts) => {
    const res = await call(method, route, { ...admin, ...opts });
    if (res.status >= 300) throw new Error(`seed ${method} ${route}: ${res.status} ${res.text}`);
    return res.data;
  };
  const insert = (table, rows) => must('POST', `/rest/v1/${table}`, { body: rows });

  await insert('agencies', [
    { id: IDS.pennywort, name: 'Pennywort Care' },
    { id: IDS.bramble, name: 'Bramblefold Support' },
  ]);
  const users = {};
  for (const [key, person] of Object.entries(PEOPLE)) {
    const user = await must('POST', '/auth/v1/admin/users', {
      body: { email: person.email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: person.name } },
    });
    users[key] = user.id;
    await must('PATCH', `/rest/v1/profiles?id=eq.${user.id}`, {
      body: { agency_id: person.agency, role: person.role },
    });
  }
  await insert('clients', [
    { id: IDS.client1, agency_id: IDS.pennywort, user_id: users.family, display_name: 'Mrs. Adeyemi', address: '14 Alder Row, Flat 2' },
    { id: IDS.client2, agency_id: IDS.pennywort, user_id: null, display_name: 'Mr. Holloway', address: '3 Quarry Lane' },
    { id: IDS.client3, agency_id: IDS.bramble, user_id: null, display_name: 'Ms. Varga', address: '27 Tanner Street' },
  ]);
  await insert('client_access', [
    { client_id: IDS.client1, door_code: '4071#', contact_name: 'Daughter', contact_phone: '555-0142' },
    { client_id: IDS.client2, door_code: '9925#', contact_name: 'Neighbor at no. 5', contact_phone: '555-0177' },
    { client_id: IDS.client3, door_code: '3318#', contact_name: 'Son', contact_phone: '555-0163' },
  ]);
  const at = (hour) => `${MONTH}-${String(new Date().getUTCDate()).padStart(2, '0')}T${hour}:00:00Z`;
  await insert('visits', [
    { id: IDS.visit1, agency_id: IDS.pennywort, client_id: IDS.client1, carer_id: users.carer, starts_at: at('09') },
    { id: IDS.visit2, agency_id: IDS.pennywort, client_id: IDS.client2, carer_id: users.carer, starts_at: at('13') },
    { id: IDS.visit3, agency_id: IDS.bramble, client_id: IDS.client3, carer_id: users.otherCarer, starts_at: at('10') },
  ]);
  const photoPath = `${IDS.visit1}/photo-1.jpg`;
  await must('POST', `/storage/v1/object/visit-photos/${photoPath}`, {
    body: new Uint8Array(PHOTO),
    headers: { 'content-type': 'image/jpeg' },
  });
  await insert('visit_notes', [
    { visit_id: IDS.visit1, author_id: users.carer, body: 'Breakfast and tablets taken. Small bruise on left arm, photo added.', photo_path: photoPath },
    { visit_id: IDS.visit2, author_id: users.carer, body: 'Mr. Holloway unsteady on the stairs today.', photo_path: null },
  ]);
  return { users, photoPath };
}
