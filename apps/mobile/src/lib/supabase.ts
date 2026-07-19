import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase config: copy apps/mobile/.env.example to apps/mobile/.env and set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.'
  );
}

const isNative = Platform.OS !== 'web';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Native: persist sessions in AsyncStorage. On web (and during any
    // Node-side rendering, where `window` doesn't exist) let supabase-js
    // pick its own storage — it uses localStorage in the browser and
    // degrades to in-memory storage elsewhere.
    ...(isNative ? { storage: AsyncStorage } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: !isNative,
    // Mobile OAuth (Google) uses the authorization-code + PKCE exchange.
    flowType: 'pkce',
  },
});

if (isNative) {
  // Refresh auth tokens only while the app is foregrounded (Supabase RN guidance).
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
