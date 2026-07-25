import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button, Card, ErrorText, Field, Screen, Subtitle, Title } from '@/components/ui';
import { type Palette } from '@/constants/palette';
import { supabase } from '@/lib/supabase';
import { useThemedStyles } from '@/lib/theme';

/**
 * Password reset, fully in-app: email → 6-digit code from the reset email →
 * new password. (The code appears in the email once custom SMTP is connected;
 * see README → auth setup.)
 */
export default function ForgotPassword() {
  const styles = useThemedStyles(createStyles);
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sendCode = async () => {
    setError(null);
    setBusy(true);
    const { error: sendError } = await supabase.auth.resetPasswordForEmail(email.trim());
    setBusy(false);
    if (sendError) {
      setError(sendError.message);
      return;
    }
    setStep('code');
  };

  const resetPassword = async () => {
    setError(null);
    setBusy(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'recovery',
    });
    if (verifyError) {
      setBusy(false);
      setError(
        verifyError.message.includes('expired') || verifyError.message.includes('invalid')
          ? "That code didn't work — check it or request a new one."
          : verifyError.message
      );
      return;
    }
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    // Verified + password set → the session exists and route guards take over.
  };

  return (
    <Screen>
      <Title>Reset password</Title>
      {step === 'email' ? (
        <>
          <Subtitle>Enter your email and we'll send you a 6-digit reset code.</Subtitle>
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
            <ErrorText>{error}</ErrorText>
            <Button
              title="Send reset code"
              onPress={sendCode}
              loading={busy}
              disabled={!email.trim()}
            />
          </Card>
        </>
      ) : (
        <>
          <Subtitle>
            We sent a code to {email.trim()}. Enter it below with your new password.
          </Subtitle>
          <Card>
            <Field
              label="6-digit code"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="123456"
            />
            <Field
              label="New password"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder="At least 8 characters"
            />
            <ErrorText>{error}</ErrorText>
            <Button
              title="Set new password"
              onPress={resetPassword}
              loading={busy}
              disabled={code.trim().length !== 6 || newPassword.length < 8}
            />
            <Text style={styles.resend} onPress={sendCode}>
              Resend code
            </Text>
          </Card>
        </>
      )}
      <Text style={styles.back} onPress={() => router.back()}>
        Back to sign in
      </Text>
    </Screen>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  resend: {
    alignSelf: 'center',
    color: palette.muted,
    fontSize: 13.5,
    fontWeight: '600',
    padding: 4,
  },
  back: {
    alignSelf: 'center',
    padding: 8,
    color: palette.cherry,
    fontSize: 15,
    fontWeight: '600',
  },
});
