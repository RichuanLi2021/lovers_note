import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { IdentityRow } from '@/components/identity-linker';
import { Screen, Subtitle, Title } from '@/components/ui';
import { CARD_COLORS, palette } from '@/constants/palette';
import { useCouple, useInitiateEndOfStory, useWithdrawEndOfStory } from '@/hooks/use-couple';
import {
  useMyProfile,
  useSetAvatar,
  useSetBirthday,
  useSetCardColor,
  useUpdateDisplayName,
} from '@/hooks/use-profile';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

const CARD_COLOR_KEYS = Object.keys(CARD_COLORS);

function toISODate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export default function Me() {
  const { session } = useAuth();
  const couple = useCouple().data;
  const profile = useMyProfile();
  const updateName = useUpdateDisplayName();
  const setCardColor = useSetCardColor();
  const setAvatar = useSetAvatar();
  const setBirthday = useSetBirthday();
  const initiateEnd = useInitiateEndOfStory();
  const withdrawEnd = useWithdrawEndOfStory();

  const [name, setName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [showBirthdayCal, setShowBirthdayCal] = useState(false);
  useEffect(() => {
    if (profile.data) setName(profile.data.display_name);
  }, [profile.data]);

  if (!session) return null;

  const partner = couple?.couple_members.find((m) => m.user_id !== session.user.id)?.users;
  const isInitiator = couple?.disconnect_initiator === session.user.id;
  const colorKey = profile.data?.card_color ?? 'blush';

  const saveName = () => {
    const trimmed = name.trim();
    setEditingName(false);
    if (!trimmed || trimmed === profile.data?.display_name) {
      setName(profile.data?.display_name ?? '');
      return;
    }
    updateName.mutate(trimmed);
  };

  const cycleCardColor = () => {
    const next =
      CARD_COLOR_KEYS[(CARD_COLOR_KEYS.indexOf(colorKey) + 1) % CARD_COLOR_KEYS.length];
    setCardColor.mutate(next);
  };

  const confirmEndOfStory = () => {
    if (!couple) return;
    Alert.alert(
      'End of Story',
      `This begins your Last Chapter: a ${couple.cooldown_days}-day cooldown before you disconnect. ` +
        `${partner?.display_name ?? 'Your person'} will be notified, and you can change your mind any time before it ends.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Begin Last Chapter',
          style: 'destructive',
          onPress: () => initiateEnd.mutate(7),
        },
      ]
    );
  };

  const confirmSignOut = () => {
    Alert.alert('Sign out?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', onPress: () => supabase.auth.signOut() },
    ]);
  };

  const onBirthdayChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setShowBirthdayCal(false);
    if (event.type !== 'set' || !date) return;
    if (Platform.OS === 'ios') setShowBirthdayCal(false);
    setBirthday.mutate(toISODate(date));
  };

  return (
    <Screen>
      <Title>Me</Title>
      <Subtitle>{session.user.email ?? session.user.phone ?? 'Guest'}</Subtitle>

      <Pressable onPress={() => setAvatar.mutate()} style={styles.avatarWrap}>
        <Avatar url={profile.data?.avatar_url} name={profile.data?.display_name} size={76} />
        <Text style={styles.avatarHint}>
          {setAvatar.isPending ? 'Uploading…' : 'Change photo'}
        </Text>
      </Pressable>

      <View style={styles.list}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Display name</Text>
          {editingName ? (
            <TextInput
              value={name}
              onChangeText={setName}
              style={styles.rowInput}
              autoFocus
              maxLength={40}
              onBlur={saveName}
              onSubmitEditing={saveName}
              returnKeyType="done"
            />
          ) : (
            <Pressable onPress={() => setEditingName(true)} hitSlop={8}>
              <Text style={styles.rowValue}>
                {updateName.isPending ? '…' : (profile.data?.display_name ?? '—')} ›
              </Text>
            </Pressable>
          )}
        </View>

        {couple && (
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Relationship</Text>
            <Text style={styles.rowValue}>
              {couple.mode === 'lovers' ? 'Lovers' : 'Talking Stage'} with{' '}
              {partner?.display_name ?? 'your person'}
            </Text>
          </View>
        )}

        <Pressable onPress={cycleCardColor} style={styles.row}>
          <Text style={styles.rowLabel}>Card color</Text>
          <View style={styles.colorValue}>
            <View style={[styles.dot, { backgroundColor: CARD_COLORS[colorKey].value }]} />
            <Text style={styles.rowValue}>
              {setCardColor.isPending ? '…' : CARD_COLORS[colorKey].label} ›
            </Text>
          </View>
        </Pressable>

        <Pressable onPress={() => setShowBirthdayCal((v) => !v)} style={styles.row}>
          <Text style={styles.rowLabel}>Birthday</Text>
          <Text style={styles.rowValue}>
            {setBirthday.isPending ? '…' : (profile.data?.birthday ?? 'Add')} ›
          </Text>
        </Pressable>
        {showBirthdayCal && (
          <DateTimePicker
            value={
              profile.data?.birthday ? new Date(profile.data.birthday) : new Date(2000, 0, 1)
            }
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            maximumDate={new Date()}
            onChange={onBirthdayChange}
            accentColor={palette.cherry}
          />
        )}

        {/* Every account links one email and one phone number. */}
        <IdentityRow kind="email" current={session.user.email ?? null} />
        <IdentityRow kind="phone" current={session.user.phone || null} />
      </View>

      {couple && (
        <View style={styles.dangerBlock}>
          {couple.status === 'active' && (
            <Pressable onPress={confirmEndOfStory} hitSlop={6}>
              <Text style={styles.dangerText}>End of Story…</Text>
            </Pressable>
          )}
          {couple.status === 'last_chapter' &&
            (isInitiator ? (
              <Pressable onPress={() => withdrawEnd.mutate()} hitSlop={6}>
                <Text style={styles.dangerText}>
                  {withdrawEnd.isPending ? '…' : 'Change of heart — stay together'}
                </Text>
              </Pressable>
            ) : (
              <Text style={styles.mutedLine}>
                Your Last Chapter is under way. Only {partner?.display_name ?? 'your person'} can
                withdraw it.
              </Text>
            ))}
        </View>
      )}

      <Pressable onPress={confirmSignOut} hitSlop={6} style={styles.signOutWrap}>
        <Text style={styles.signOut}>Sign out</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatarWrap: {
    alignItems: 'center',
    gap: 7,
    marginTop: 6,
  },
  avatarHint: {
    fontSize: 12.5,
    fontWeight: '600',
    color: palette.cherry,
  },
  list: {
    marginTop: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
  },
  rowLabel: {
    fontSize: 15,
    color: palette.ink,
  },
  rowValue: {
    fontSize: 13.5,
    color: palette.muted,
  },
  rowInput: {
    flex: 1,
    textAlign: 'right',
    fontSize: 15,
    color: palette.ink,
    paddingVertical: 0,
  },
  colorValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#D9CBD2',
  },
  dangerBlock: {
    marginTop: 22,
    gap: 10,
  },
  dangerText: {
    fontSize: 15,
    fontWeight: '600',
    color: palette.cherry,
  },
  mutedLine: {
    fontSize: 13.5,
    color: palette.muted,
    lineHeight: 19,
  },
  signOutWrap: {
    marginTop: 14,
  },
  signOut: {
    fontSize: 14.5,
    color: palette.muted,
  },
});
