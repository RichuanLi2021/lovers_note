import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button, ErrorText } from '@/components/ui';
import { type Palette, serif } from '@/constants/palette';
import { useTheme, useThemedStyles } from '@/lib/theme';
import { useClaimInvite, useCouple, useCreateInvite } from '@/hooks/use-couple';
import { createTestPartnerAndClaim } from '@/lib/dev-partner';
import type { CoupleMode, Invite } from '@/lib/types';

const CLAIM_ERRORS: Record<string, string> = {
  invite_not_found: "We couldn't find that code. Double-check it with your person.",
  invite_expired: 'That code has expired — ask them for a fresh one.',
  cannot_claim_own_invite: "That's your own code — send it to your person instead.",
  already_paired: "You're already connected with someone.",
  inviter_already_paired: "They're already connected with someone.",
};

/** The unpaired Zone, reduced to its essence: the ampersand, a code, one button. */
export function PairPrompt() {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [mode, setMode] = useState<CoupleMode>('lovers');
  const [invite, setInvite] = useState<Invite | null>(null);
  const [code, setCode] = useState('');
  const [showClaim, setShowClaim] = useState(false);
  const [devBusy, setDevBusy] = useState(false);

  const queryClient = useQueryClient();
  const createInvite = useCreateInvite();
  const claimInvite = useClaimInvite();
  // While an invite is out, poll so the Zone unlocks the moment they join.
  useCouple({ poll: !!invite });

  const shareInvite = (inviteCode: string) => {
    Share.share({
      message:
        `Join me on Lovers Note — a private space just for the two of us. ` +
        `My invite code: ${inviteCode}`,
    });
  };

  const simulatePartner = async (inviteCode: string) => {
    setDevBusy(true);
    try {
      const creds = await createTestPartnerAndClaim(inviteCode);
      await queryClient.invalidateQueries({ queryKey: ['couple'] });
      Alert.alert(
        'Test partner joined 🎉',
        `Your space is now paired.\n\nTo drive the other side later, sign in as:\n\n${creds.email}\n${creds.password}`
      );
    } catch (e) {
      Alert.alert('Dev pairing failed', e instanceof Error ? e.message : String(e));
    } finally {
      setDevBusy(false);
    }
  };

  const claimErrorMessage = (() => {
    const raw = claimInvite.error?.message ?? '';
    const known = Object.keys(CLAIM_ERRORS).find((key) => raw.includes(key));
    if (known) return CLAIM_ERRORS[known];
    return claimInvite.isError ? 'Something went wrong. Try again.' : null;
  })();

  return (
    <View style={styles.wrap}>
      <Text style={styles.amp}>&</Text>
      <Text style={styles.heading}>Your space is ready</Text>
      <Text style={styles.copy}>
        It just needs your person. Share your code — it works for 72 hours.
      </Text>

      {!invite && (
        <View style={styles.modeRow}>
          <ModeOption
            label="Lovers"
            active={mode === 'lovers'}
            onPress={() => setMode('lovers')}
          />
          <ModeOption
            label="Talking Stage"
            active={mode === 'talking_stage'}
            onPress={() => setMode('talking_stage')}
          />
        </View>
      )}

      {invite ? (
        <>
          <Text style={styles.code}>{invite.code}</Text>
          <View style={styles.waitingRow}>
            <ActivityIndicator color={palette.cherry} size="small" />
            <Text style={styles.waitingText}>Waiting for them to join…</Text>
          </View>
          <View style={styles.actions}>
            <Button title="Share code" onPress={() => shareInvite(invite.code)} />
            {__DEV__ && (
              <Button
                title={devBusy ? 'Joining…' : 'Simulate partner joining (dev)'}
                onPress={() => simulatePartner(invite.code)}
                variant="text"
                disabled={devBusy}
              />
            )}
          </View>
        </>
      ) : (
        <View style={styles.actions}>
          <ErrorText>
            {createInvite.isError ? 'Could not create an invite. Try again.' : null}
          </ErrorText>
          <Button
            title="Create invite code"
            onPress={() =>
              createInvite.mutate(mode, { onSuccess: (created) => setInvite(created) })
            }
            loading={createInvite.isPending}
          />
        </View>
      )}

      {showClaim ? (
        <View style={styles.claimBlock}>
          <TextInput
            value={code}
            onChangeText={(next) => setCode(next.toUpperCase())}
            placeholder="Enter their code"
            placeholderTextColor={palette.muted}
            style={styles.claimInput}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
          />
          <ErrorText>{claimErrorMessage}</ErrorText>
          <Button
            title="Join your person"
            onPress={() => claimInvite.mutate(code.trim())}
            loading={claimInvite.isPending}
            disabled={code.trim().length !== 6}
            variant="ghost"
          />
        </View>
      ) : (
        <Button title="I have a code" onPress={() => setShowClaim(true)} variant="text" />
      )}
    </View>
  );
}

function ModeOption({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} hitSlop={6} style={styles.modeOption}>
      <Text style={[styles.modeLabel, active && styles.modeLabelOn]}>{label}</Text>
      {active && <View style={styles.modeUnderline} />}
    </Pressable>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingTop: 46,
    paddingHorizontal: 6,
    gap: 10,
  },
  amp: {
    fontFamily: serif.italic,
    fontSize: 84,
    lineHeight: 96,
    color: palette.cherry,
  },
  heading: {
    fontFamily: serif.medium,
    fontSize: 24,
    color: palette.ink,
  },
  copy: {
    fontSize: 13.5,
    color: palette.muted,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 260,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 22,
    marginTop: 8,
  },
  modeOption: {
    alignItems: 'center',
    gap: 5,
  },
  modeLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.muted,
  },
  modeLabelOn: {
    color: palette.ink,
  },
  modeUnderline: {
    height: 2,
    alignSelf: 'stretch',
    backgroundColor: palette.cherry,
    borderRadius: 1,
  },
  code: {
    fontFamily: serif.medium,
    fontSize: 34,
    letterSpacing: 9,
    color: palette.ink,
    marginTop: 12,
    paddingLeft: 9,
  },
  waitingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  waitingText: {
    color: palette.muted,
    fontSize: 13,
  },
  actions: {
    alignSelf: 'stretch',
    gap: 6,
    marginTop: 10,
  },
  claimBlock: {
    alignSelf: 'stretch',
    gap: 8,
    marginTop: 6,
  },
  claimInput: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
    paddingVertical: 9,
    fontSize: 18,
    letterSpacing: 4,
    color: palette.ink,
    textAlign: 'center',
  },
});
