import { createClient } from '@supabase/supabase-js';

/**
 * Dev-only helper for testing pairing with a single device: signs up a real
 * throwaway account via the normal auth API and claims the given invite code
 * as that account — exactly what a second phone would do.
 *
 * Only reachable from __DEV__ UI. Requires email confirmations to be
 * disabled on the project (they are, in dev).
 */
export type TestPartner = { email: string; password: string };

export async function createTestPartnerAndClaim(code: string): Promise<TestPartner> {
  const suffix = Date.now().toString(36);
  const email = `test-partner-${suffix}@example.com`;
  const password = `dev-${suffix}-Aa1!`;

  // Ephemeral client: its session must not touch the real user's storage.
  const client = createClient(
    process.env.EXPO_PUBLIC_SUPABASE_URL!,
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  );

  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: { data: { display_name: 'Test Partner' } },
  });
  if (error) throw error;
  if (!data.session) {
    throw new Error(
      'Signup returned no session — email confirmations are probably enabled on the project.'
    );
  }

  const { error: claimError } = await client.rpc('claim_invite', { p_code: code });
  if (claimError) throw claimError;

  await client.auth.signOut();
  return { email, password };
}
