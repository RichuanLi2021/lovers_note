import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppleLogo, GoogleLogo, MailIcon } from '@/components/icons';
import { Button, ErrorText, Field, Screen, Subtitle, Title } from '@/components/ui';
import { type Palette } from '@/constants/palette';
import { signInAsGuest, signInWithApple, signInWithGoogle } from '@/lib/oauth';
import { useTheme, useThemedStyles } from '@/lib/theme';

/**
 * Sign-in hub, phone-first (Uber pattern): one number field up top, then the
 * other ways in as round brand-icon buttons — Apple, Google, email — and guest.
 */
export default function AuthHub() {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const normalized = (() => {
    const digits = phone.replace(/[^\d+]/g, '');
    if (!digits) return '';
    return digits.startsWith('+') ? digits : `+${digits}`;
  })();

  const continueWithPhone = () => {
    setError(null);
    router.push({ pathname: '/verify', params: { phone: normalized } });
  };

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (!message.includes('canceled') && !message.includes('cancelled')) setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen centered>
      <Title>Lovers Note</Title>
      <Subtitle>A private space for two. Plan dates, save memories, grow together.</Subtitle>

      <View style={styles.phoneBlock}>
        <Field
          label="Phone number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          placeholder="+1 415 555 0123"
        />
        {__DEV__ && <Text style={styles.devHint}>dev: +14155550123 accepts code 123456</Text>}
        <ErrorText>{error}</ErrorText>
        <Button title="Continue" onPress={continueWithPhone} disabled={normalized.length < 8} />
      </View>

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <View style={[styles.iconRow, busy && styles.dim]}>
        <Pressable
          onPress={() => run(signInWithApple)}
          disabled={busy}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          accessibilityLabel="Sign in with Apple">
          <AppleLogo size={23} color={palette.ink} />
        </Pressable>
        <Pressable
          onPress={() => run(signInWithGoogle)}
          disabled={busy}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          accessibilityLabel="Sign in with Google">
          <GoogleLogo size={22} />
        </Pressable>
        <Pressable
          onPress={() => router.push('/email')}
          disabled={busy}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          accessibilityLabel="Continue with email">
          <MailIcon size={22} color={palette.ink} />
        </Pressable>
      </View>

      <Button title="Continue as guest" variant="text" onPress={() => run(signInAsGuest)} />
    </Screen>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  phoneBlock: {
    gap: 10,
    marginTop: 10,
  },
  devHint: {
    fontSize: 12,
    color: palette.muted,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 4,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: palette.line,
  },
  dividerText: {
    fontSize: 12,
    color: palette.muted,
  },
  iconRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 22,
    marginTop: 4,
  },
  iconButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: palette.bg,
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: palette.blush,
  },
  dim: {
    opacity: 0.5,
  },
});
