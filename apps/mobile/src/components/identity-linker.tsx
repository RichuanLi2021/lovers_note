import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { type Palette } from '@/constants/palette';
import { supabase } from '@/lib/supabase';
import { useTheme, useThemedStyles } from '@/lib/theme';

type Kind = 'email' | 'phone';

/**
 * One row per identifier — every account links one email and one phone.
 * Adding the missing one: enter it → receive a 6-digit code → verify.
 */
export function IdentityRow({ kind, current }: { kind: Kind; current: string | null }) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [step, setStep] = useState<'idle' | 'input' | 'code'>('idle');
  const [value, setValue] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const label = kind === 'email' ? 'Email' : 'Phone';
  const normalized = kind === 'phone' ? value.replace(/[^\d+]/g, '') : value.trim();

  const requestCode = async () => {
    setError(null);
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser(
      kind === 'email' ? { email: normalized } : { phone: normalized }
    );
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setStep('code');
  };

  const verify = async () => {
    setError(null);
    setBusy(true);
    const { error: verifyError } = await supabase.auth.verifyOtp(
      kind === 'email'
        ? { email: normalized, token: code.trim(), type: 'email_change' }
        : { phone: normalized, token: code.trim(), type: 'phone_change' }
    );
    setBusy(false);
    if (verifyError) {
      setError(
        verifyError.message.includes('expired') || verifyError.message.includes('invalid')
          ? "That code didn't work — check it or try again."
          : verifyError.message
      );
      return;
    }
    setStep('idle');
    setValue('');
    setCode('');
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={styles.rowLabel}>{label}</Text>
        {current ? (
          <Text style={styles.rowValue}>{current}</Text>
        ) : step === 'idle' ? (
          <Pressable onPress={() => setStep('input')} hitSlop={8}>
            <Text style={styles.addLink}>Add ›</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => setStep('idle')} hitSlop={8}>
            <Text style={styles.rowValue}>cancel</Text>
          </Pressable>
        )}
      </View>

      {!current && step === 'input' && (
        <View style={styles.editor}>
          <TextInput
            value={value}
            onChangeText={setValue}
            placeholder={kind === 'email' ? 'you@example.com' : '+1 415 555 0123'}
            placeholderTextColor={palette.muted}
            style={styles.input}
            autoCapitalize="none"
            keyboardType={kind === 'email' ? 'email-address' : 'phone-pad'}
            autoCorrect={false}
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <Pressable onPress={requestCode} disabled={busy || normalized.length < 5} hitSlop={6}>
            <Text style={[styles.action, (busy || normalized.length < 5) && styles.dim]}>
              {busy ? '…' : 'Send verification code'}
            </Text>
          </Pressable>
        </View>
      )}

      {!current && step === 'code' && (
        <View style={styles.editor}>
          <Text style={styles.hint}>Enter the 6-digit code sent to {normalized}.</Text>
          <TextInput
            value={code}
            onChangeText={setCode}
            placeholder="123456"
            placeholderTextColor={palette.muted}
            style={styles.input}
            keyboardType="number-pad"
            maxLength={6}
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <Pressable onPress={verify} disabled={busy || code.trim().length !== 6} hitSlop={6}>
            <Text style={[styles.action, (busy || code.trim().length !== 6) && styles.dim]}>
              {busy ? '…' : 'Verify & link'}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  wrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 14,
  },
  rowLabel: {
    fontSize: 15,
    color: palette.ink,
  },
  rowValue: {
    fontSize: 13.5,
    color: palette.muted,
  },
  addLink: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.cherry,
  },
  editor: {
    paddingBottom: 14,
    gap: 8,
  },
  hint: {
    fontSize: 12.5,
    color: palette.muted,
  },
  input: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
    paddingVertical: 8,
    fontSize: 15,
    color: palette.ink,
  },
  error: {
    fontSize: 13,
    color: palette.cherry,
  },
  action: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.cherry,
  },
  dim: {
    opacity: 0.5,
  },
});
