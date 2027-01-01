import { supabase } from './supabase';
import { log } from './log';
import { makeInviteCode } from './invite';
import { withRetry } from './retry';
import type { Agency, ClientAccess, Note, Profile, VisitRow } from './types';

const VISIT_COLUMNS = 'id, starts_at, status, clients ( id, display_name, address )';

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  log('auth', 'signed in', JSON.stringify(data.session));
  return data.session;
}

export async function signUp(email: string, password: string, fullName: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });
  if (error) throw error;
  return data.session;
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function myProfile(): Promise<Profile> {
  const { data: auth } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, agency_id, role, full_name')
    .eq('id', auth.user!.id)
    .single();
  if (error) throw error;
  return data as Profile;
}

export async function myAgency(): Promise<Agency | null> {
  const profile = await myProfile();
  if (!profile.agency_id) return null;
  const { data, error } = await supabase
    .from('agencies')
    .select('id, name, plan')
    .eq('id', profile.agency_id)
    .single();
  if (error) throw error;
  return data as Agency;
}

export async function listVisits(): Promise<VisitRow[]> {
  return withRetry(async () => {
    const { data, error } = await supabase.from('visits').select(VISIT_COLUMNS).order('starts_at');
    if (error) throw error;
    return data as unknown as VisitRow[];
  });
}

export async function getVisit(id: string): Promise<{ visit: VisitRow; access: ClientAccess | null }> {
  const { data, error } = await supabase.from('visits').select(VISIT_COLUMNS).eq('id', id).single();
  if (error) throw new Error('Visit not found');
  const visit = data as unknown as VisitRow;
  const access = await supabase
    .from('client_access')
    .select('door_code, contact_name, contact_phone')
    .eq('client_id', visit.clients!.id)
    .maybeSingle();
  log('visit', 'opened', visit.clients, access.data);
  return { visit, access: access.data as ClientAccess | null };
}

export async function listNotes(visitId: string): Promise<Note[]> {
  const { data, error } = await supabase
    .from('visit_notes')
    .select('id, body, created_at, photo_path')
    .eq('visit_id', visitId)
    .order('created_at');
  if (error) throw error;
  // Photo links are signed for this user and stop working after five minutes.
  return Promise.all(
    data.map(async (n) => {
      if (!n.photo_path) return { ...n, photo_url: null };
      const signed = await supabase.storage.from('visit-photos').createSignedUrl(n.photo_path, 300);
      return { ...n, photo_url: signed.data?.signedUrl ?? null };
    }),
  );
}

export async function addNote(visitId: string, body: string, photo?: { data: ArrayBuffer | Blob; type: string }) {
  const profile = await myProfile();
  let photoPath: string | null = null;
  if (photo) {
    const existing = await listNotes(visitId);
    photoPath = `${visitId}/photo-${existing.length + 1}.jpg`;
    const upload = await supabase.storage
      .from('visit-photos')
      .upload(photoPath, photo.data, { contentType: photo.type });
    if (upload.error) throw upload.error;
  }
  const { error } = await supabase
    .from('visit_notes')
    .insert({ visit_id: visitId, author_id: profile.id, body, photo_path: photoPath });
  if (error) throw error;
  log('note', 'saved', visitId, body);
}

export async function completeVisit(id: string) {
  const { error } = await supabase.from('visits').update({ status: 'done' }).eq('id', id);
  if (error) throw error;
}

export async function exportMyVisits(month: string) {
  const { data, error } = await supabase.functions.invoke('visit-export', { body: { month } });
  if (error) throw error;
  return data as { rows: { starts_at: string; client: string; address: string; notes: string[] }[] };
}

export async function createInvite(role: 'carer' | 'client') {
  const profile = await myProfile();
  const code = makeInviteCode();
  const { error } = await supabase
    .from('invites')
    .insert({ code, agency_id: profile.agency_id, role, created_by: profile.id });
  if (error) throw error;
  return code;
}

export async function redeemInvite(code: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('redeem_invite', { p_code: code.trim() });
  if (error) throw error;
  return data === true;
}

export async function monthlyReport(month: string) {
  const { data, error } = await supabase.rpc('monthly_report', { p_month: month });
  if (error) throw error;
  return data as { visits: number; done: number };
}

// Called when the checkout screen reports a successful payment.
export async function activatePro() {
  const agency = await myAgency();
  const { error } = await supabase.from('agencies').update({ plan: 'pro' }).eq('id', agency!.id);
  if (error) throw error;
}
