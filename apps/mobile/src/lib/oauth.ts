import * as AppleAuthentication from 'expo-apple-authentication';
import { makeRedirectUri } from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

/**
 * OAuth via the system browser (PKCE code exchange). Used by Google always,
 * and by Apple where the native module isn't available (Expo Go, Android).
 * The provider must be enabled in Supabase Dashboard → Auth → Providers.
 */
async function oauthViaBrowser(provider: 'google' | 'apple', friendlyName: string): Promise<void> {
  const redirectTo = makeRedirectUri();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;

  // Pre-flight: when the provider isn't configured, the authorize URL answers
  // with a JSON error instead of redirecting — catch it here so the user sees
  // a real message instead of raw JSON in a browser tab.
  const notConfigured = new Error(
    `${friendlyName} sign-in is not set up yet — enable the ${friendlyName} provider in the Supabase dashboard.`
  );
  try {
    const probe = await fetch(data.url);
    if ((probe.headers.get('content-type') ?? '').includes('application/json')) {
      throw notConfigured;
    }
  } catch (e) {
    if (e === notConfigured) throw e;
    // Network hiccups on the probe shouldn't block the real attempt.
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return; // user cancelled

  const code = new URL(result.url).searchParams.get('code');
  if (!code) {
    const errorDescription = new URL(result.url).searchParams.get('error_description');
    throw new Error(errorDescription ?? `${friendlyName} sign-in did not return a code.`);
  }
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;
}

export async function signInWithGoogle(): Promise<void> {
  await oauthViaBrowser('google', 'Google');
}

/**
 * Sign in with Apple: native sheet on iOS builds that have the module
 * (dev/production), browser flow everywhere else (Expo Go, Android).
 */
export async function signInWithApple(): Promise<void> {
  const nativeAvailable =
    Platform.OS === 'ios' &&
    (await AppleAuthentication.isAvailableAsync().catch(() => false));

  if (!nativeAvailable) {
    await oauthViaBrowser('apple', 'Apple');
    return;
  }

  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
  });
  if (!credential.identityToken) throw new Error('Apple sign-in returned no identity token.');

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
  });
  if (error) throw error;

  // Apple only shares the name on the very first authorization — keep it.
  const givenName = credential.fullName?.givenName;
  if (givenName && data.user && !data.user.user_metadata?.display_name) {
    await supabase.auth.updateUser({ data: { display_name: givenName } });
    await supabase.from('users').update({ display_name: givenName }).eq('id', data.user.id);
  }
}

/** Guest mode: an anonymous session; link email/phone later from the Me tab. */
export async function signInAsGuest(): Promise<void> {
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
}
