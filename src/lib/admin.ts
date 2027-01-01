import { supabase } from './supabase';

// Managers add carers from the Team screen. The server decides which agency the
// new carer joins; agencyId is kept so the screen does not change.
export async function addCarer(_agencyId: string, email: string, password: string, fullName: string) {
  const { data, error } = await supabase.functions.invoke('add-carer', {
    body: { email, password, fullName },
  });
  if (error) throw error;
  return (data as { id: string }).id;
}
