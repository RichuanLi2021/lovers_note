import { Link, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button, Card, ErrorText, Field, Screen, Subtitle, Title } from '@/components/ui';
import { type Palette } from '@/constants/palette';
import { supabase } from '@/lib/supabase';
import { useThemedStyles } from '@/lib/theme';

export default function EmailSignIn() {
  const styles = useThemedStyles(createStyles);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    setBusy(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (signInError) {
      setError(
        signInError.message === 'Invalid login credentials'
          ? "That email and password don't match."
          : signInError.message
      );
    }
    // On success the auth listener flips the route guards automatically.
  };

  return (
    <Screen>
      <Title>Continue with email</Title>
      <Subtitle>Sign in with your email and password.</Subtitle>
      <Card>
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="you@example.com"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="••••••••"
        />
        <ErrorText>{error}</ErrorText>
        <Button
          title="Sign in"
          onPress={submit}
          loading={busy}
          disabled={!email.trim() || !password}
        />
        <Text style={styles.forgot} onPress={() => router.push('/forgot')}>
          Forgot password?
        </Text>
      </Card>
      <Link href="/sign-up" style={styles.link}>
        <Text style={styles.linkText}>New here? Create an account</Text>
      </Link>
      <Text style={styles.back} onPress={() => router.back()}>
        Back
      </Text>
    </Screen>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  forgot: {
    alignSelf: 'center',
    color: palette.muted,
    fontSize: 13.5,
    fontWeight: '600',
    padding: 4,
  },
  link: {
    alignSelf: 'center',
    padding: 8,
  },
  linkText: {
    color: palette.cherry,
    fontSize: 15,
    fontWeight: '600',
  },
  back: {
    alignSelf: 'center',
    padding: 4,
    color: palette.muted,
    fontSize: 14,
    fontWeight: '600',
  },
});
