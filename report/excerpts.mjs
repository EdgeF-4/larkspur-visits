// The lines that carry each fix, picked by hand for the report. Every + and -
// line here must exist in `git diff vulnerable fixed` (build-report.mjs checks
// it and stops if one does not), so the report cannot drift from the code.
// A line that is only "..." marks where lines were left out.
// `show` picks which requests from the evidence the report prints.
export const EXCERPTS = {
  'F-01': { show: [0, 1], file: 'src/lib/admin.ts', lines: `
-const admin = createClient(SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_SERVICE_KEY!, {
...
+  const { data, error } = await supabase.functions.invoke('add-carer', {
+    body: { email, password, fullName },`, more: 'The new server function checks that the caller is a manager. Taking the key out of the code is half the fix: the copy people already downloaded still works until the signing secret is changed. Each test run here starts with a new secret. In a live app that change also ends the old public key, so installed copies stop working until they update. Release the new version first, then change the secret.' },
  'F-02': { show: [0, 1], file: 'supabase/migrations/20260102000001_fix_f02_client_access.sql', lines: `
+alter table public.client_access enable row level security;
+revoke all on public.client_access from anon;
+create policy "people who visit this home read its access details" on public.client_access
+  for select to authenticated using (public.can_see_client(client_id));` },
  'F-05': { show: [0, 6, 8], file: 'supabase/migrations/20260102000002_fix_f05_agency_scope.sql', lines: `
+drop policy "signed in users read clients" on public.clients;
+create policy "involved people read clients" on public.clients
+  for select to authenticated using (public.can_see_client(id));
...
+revoke insert, update, delete on public.visits from anon, authenticated;
+grant update (status) on public.visits to authenticated;`, more: 'Visits and notes get the same treatment. This fix was incomplete until the last review: it let in everyone who may see a visit, so a client\'s relative who works as a carer at another agency could write notes on it. The third request above shows that. A second migration now checks the agency before anything is written.' },
  'F-04': { show: [0, 2], file: 'supabase/functions/visit-export/index.ts', lines: `
-  const { userId, month } = await req.json();
+  const userId = (await who.json()).id;
...
-  const res = await fetch(query, { headers: { apikey: serviceKey, authorization: \`Bearer \${serviceKey}\` } });
+  const res = await fetch(query, { headers: { apikey: anonKey, authorization } });`, more: 'The first fix changed only who the caller could claim to be. The second pass showed that a carer who had left an agency still got its visits, because the query ran with the server key. The last line above is what closed it.' },
  'F-03': { show: [0, 2], file: 'supabase/migrations/20260102000003_fix_f03_private_photos.sql', lines: `
+update storage.buckets
+set public = false, file_size_limit = 10485760, allowed_mime_types = array['image/jpeg', 'image/png']
+where id = 'visit-photos';
...
+create policy "involved people view photos" on storage.objects
+  for select to authenticated using (bucket_id = 'visit-photos' and public.can_see_photo(name));`, more: 'The app now asks for a signed link that stops working after five minutes.' },
  'F-06': { show: [0, 1], file: 'supabase/migrations/20260102000004_fix_f06_invites.sql', lines: `
+  bytes bytea := extensions.gen_random_bytes(12);
...
+  if (select count(*) from public.invite_failures
+      where user_id = auth.uid() and at > now() - interval '15 minutes') >= 5 then
+    raise exception 'too many attempts, try again later';`, more: 'The limit is per account, and someone could open more accounts. The 60-bit code is what makes guessing hopeless; the limit makes an attempt slow and visible. Codes also expire after 48 hours.' },
  'F-12': { show: [0, 1], file: 'supabase/migrations/20260102000005_fix_f12_plan.sql', lines: `
+revoke insert, update, delete on public.agencies from anon, authenticated;
+grant update (name) on public.agencies to authenticated;` },
  'F-08': { show: [0], file: 'src/lib/supabase.ts', lines: `
-    storage: AsyncStorage,
+    storage: sessionStorage,`, more: 'The new module (src/lib/sessionStorage.ts) keeps the session in the Keychain or Keystore and moves an old plain copy across once, then deletes it.' },
  'F-09': { show: [0], file: 'src/lib/deeplink.ts', lines: `
-  if (params.action === 'complete') await actions.complete(params.id);
-  if (params.next) await actions.openUrl(params.next);
+  const url = params.next ? safeNext(params.next) : null;
+  if (url) await actions.openUrl(url);` },
  'F-11': { show: [0], file: 'src/lib/api.ts', lines: `
-  log('auth', 'signed in', JSON.stringify(data.session));
+  log('auth', 'signed in');
...
-  log('visit', 'opened', visit.clients, access.data);
+  log('visit', 'opened', { visit: id });`, more: 'Release builds now log nothing at all.' },
  'F-16': { show: [0], file: 'app.json', lines: `
-      ["expo-build-properties", { "android": { "usesCleartextTraffic": true } }]
+      ["expo-build-properties", { "android": { "usesCleartextTraffic": false } }]` },
  'F-17': { show: [0], file: 'app.json', lines: `
+      "allowBackup": false,
+      "blockedPermissions": [
+        "android.permission.RECORD_AUDIO",
+        "android.permission.SYSTEM_ALERT_WINDOW",`, more: 'This is the app\'s own manifest. The installed app shows what the libraries add on top: fingerprint access, which is now blocked too, and a permission to notice screenshots, which comes with the library that prevents them.' },
  'F-13': { show: [0], file: 'supabase/migrations/20260103000001_fix_f13_profiles_scope.sql', lines: `
+    id = auth.uid()
+    or (agency_id = public.my_agency() and public.my_role() in ('manager', 'carer'))` },
  'F-07': { show: [0], file: 'supabase/migrations/20260104000001_fix_f07_keep_visit_history.sql', lines: `
+      where v.client_id = p_client and v.carer_id = auth.uid()
+        and v.starts_at > now() - interval '14 days'))
...
+create policy "people who visit this home now read its access details" on public.client_access
+  for select to authenticated using (public.can_enter_home(client_id));`, more: 'On the first build the wider hole in F-02 gave the same access; this one only shows once F-02 is closed. Fourteen days is a guess at what the agency needs. It is one number, and the agency should choose it. It covers the door code and contact only: a carer still sees who they visited, and their own notes and photos. The first version of this fix got that wrong. It hid the client\'s name on older visits too, which broke the timesheet of an earlier month. A later check caught it, and that timesheet is now one of the everyday journeys.' },
  'F-14': { show: [0, 1], file: 'supabase/migrations/20260103000003_fix_f14_note_integrity.sql', lines: `
+  new.created_at := now();
+  if new.photo_path is not null and split_part(new.photo_path, '/', 1) <> new.visit_id::text then
+    raise exception 'a note''s photo must belong to its own visit';` },
  'F-15': { show: [0, 1, 2], file: 'src/lib/supabase.ts', lines: `
+  global: { headers: { 'Cache-Control': 'no-store' } },`, more: 'Reading the code did not show this one. The fixed app was built, installed on an Android emulator, used and signed out of. Then its files were searched: the door code, the contact, the note and its photo were all still in the cache folders. After the fix the same search finds nothing. The last review then found one more copy: the photo picker keeps its own of every photo a carer attaches. That is now deleted as soon as it is read, and checked on the emulator too. Reading those files takes root, so this is about a lost or seized phone, not about other apps.' },
  'F-10': { show: [0, 1], file: 'supabase/config.toml', lines: `
+minimum_password_length = 10
+password_requirements = "lower_upper_letters_digits"
...
-enable_confirmations = false
+enable_confirmations = true` },
};
