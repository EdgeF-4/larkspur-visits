import 'react-native-url-polyfill/auto';
import { sessionStorage } from './sessionStorage';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  // Keeps Android's HTTP cache from writing replies (door codes, notes) to disk.
  global: { headers: { 'Cache-Control': 'no-store' } },
  auth: {
    storage: sessionStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
