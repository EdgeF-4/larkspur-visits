import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL } from './supabase';

// Managers add carers from the Team screen. Creating a login needs the
// service key, so this client is only used by that screen.
const admin = createClient(SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_SERVICE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export async function addCarer(agencyId: string, email: string, password: string, fullName: string) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error) throw error;
  const update = await admin
    .from('profiles')
    .update({ agency_id: agencyId, role: 'carer', full_name: fullName })
    .eq('id', data.user.id);
  if (update.error) throw update.error;
  return data.user.id;
}
