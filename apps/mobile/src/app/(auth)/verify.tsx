import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button, Card, ErrorText, Field, Screen, Subtitle, Title } from '@/components/ui';
import { type Palette } from '@/constants/palette';
import { supabase } from '@/lib/supabase';
import { useThemedStyles } from '@/lib/theme';

/** SMS code entry — the code is requested as soon as this screen opens. */
export default function VerifyPhone() {
  const styles = useThemedStyles(createStyles);
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const requested = useRef(false);

  const sendCode = async () => {
    setError(null);
    const { error: sendError } = await supabase.auth.signInWithOtp({ phone });
    if (sendError) {
      setError(
        sendError.message.includes('provider')
          ? 'SMS is not configured yet — in development, use the test number +14155550123.'
          : sendError.message
      );
      return;
    }
    setSent(true);
  };

  useEffect(() => {
    if (!requested.current && phone) {
      requested.current = true;
      sendCode();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone]);

  const verify = async () => {
    setError(null);
    setBusy(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      phone: phone!,
      token: code.trim(),
      type: 'sms',
    });
    setBusy(false);
    if (verifyError) {
      setError(
        verifyError.message.includes('expired') || verifyError.message.includes('invalid')
          ? "That code didn't work — check it or request a new one."
          : verifyError.message
      );
    }
    // On success the auth listener flips the route guards automatically.
  };

  return (
    <Screen>
      <Title>Enter the code</Title>
      <Subtitle>
        {sent
          ? `We texted a 6-digit code to ${phone}.`
          : `Sending a code to ${phone}…`}
      </Subtitle>
      <Card>
        <Field
          label="Verification code"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          maxLength={6}
          placeholder="123456"
          autoFocus
        />
        <ErrorText>{error}</ErrorText>
        <Button
          title="Verify"
          onPress={verify}
          loading={busy}
          disabled={code.trim().length !== 6}
        />
        <Text style={styles.resend} onPress={sendCode}>
          Resend code
        </Text>
      </Card>
      <Text style={styles.back} onPress={() => router.back()}>
        Use a different number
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
