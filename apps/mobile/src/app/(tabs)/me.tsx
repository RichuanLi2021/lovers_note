import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { IdentityRow } from '@/components/identity-linker';
import { Button, Card, Chip, IconTileRow, Screen, SectionLabel } from '@/components/ui';
import {
  ACCENTS,
  CARD_COLORS,
  elevation,
  radius,
  space,
  type as typeScale,
  type Palette,
} from '@/constants/palette';
import { useTheme, useThemedStyles, type ThemeMode } from '@/lib/theme';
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

const THEME_MODES: { key: ThemeMode; label: string }[] = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
];

export default function Me() {
  const { palette, mode, setMode, accent, setAccent } = useTheme();
  const styles = useThemedStyles(createStyles);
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
  const [exporting, setExporting] = useState(false);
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

  const cycleTheme = () => {
    const index = THEME_MODES.findIndex((m) => m.key === mode);
    setMode(THEME_MODES[(index + 1) % THEME_MODES.length].key);
  };

  const runExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const { exportCoupleData } = await import('@/lib/export');
      await exportCoupleData();
    } catch (e) {
      Alert.alert('Export failed', e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(false);
    }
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

  const relationship = couple
    ? `${couple.mode === 'lovers' ? 'Lovers' : 'Talking Stage'} with ${partner?.display_name ?? 'your person'}`
    : 'Not paired yet';

  return (
    <Screen
      loading={profile.isLoading}
      error={profile.isError}
      onRetry={() => profile.refetch()}>
      <View style={styles.header}>
        <Pressable
          onPress={() => setAvatar.mutate()}
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
          style={({ pressed }) => [styles.avatarPress, pressed && styles.pressed]}>
          <View style={styles.avatarRing}>
            <Avatar url={profile.data?.avatar_url} name={profile.data?.display_name} size={84} />
          </View>
          <Text style={styles.avatarHint}>
            {setAvatar.isPending ? 'Uploading…' : 'Change photo'}
          </Text>
        </Pressable>

        {editingName ? (
          <TextInput
            value={name}
            onChangeText={setName}
            style={styles.nameInput}
            autoFocus
            maxLength={40}
            onBlur={saveName}
            onSubmitEditing={saveName}
            returnKeyType="done"
            accessibilityLabel="Display name"
          />
        ) : (
          <Pressable
            onPress={() => setEditingName(true)}
            accessibilityRole="button"
            accessibilityLabel="Edit display name"
            hitSlop={space.md}
            style={({ pressed }) => [styles.namePress, pressed && styles.pressed]}>
            <Text style={styles.name}>
              {updateName.isPending ? '…' : (profile.data?.display_name ?? '—')}
            </Text>
          </Pressable>
        )}

        <Text style={styles.relationship}>{relationship}</Text>
      </View>

      <View style={styles.group}>
        <SectionLabel>Theme color</SectionLabel>
        <View style={styles.accentRow}>
          {ACCENTS.map((option) => (
            <Chip
              key={option.key}
              label={option.label}
              active={accent === option.key}
              onPress={() => setAccent(option.key)}
            />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <SectionLabel>Settings</SectionLabel>
        <IconTileRow
          icon="🌗"
          label="Appearance"
          value={THEME_MODES.find((m) => m.key === mode)?.label}
          onPress={cycleTheme}
        />
        <IconTileRow
          icon="🎨"
          label="Card color"
          value={setCardColor.isPending ? '…' : CARD_COLORS[colorKey].label}
          onPress={cycleCardColor}
        />
        <IconTileRow
          icon="🎂"
          label="Birthday"
          value={setBirthday.isPending ? '…' : (profile.data?.birthday ?? 'Add')}
          onPress={() => setShowBirthdayCal((v) => !v)}
        />
        {showBirthdayCal && (
          <Card>
            <DateTimePicker
              value={
                profile.data?.birthday ? new Date(profile.data.birthday) : new Date(2000, 0, 1)
              }
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              maximumDate={new Date()}
              onChange={onBirthdayChange}
              accentColor={palette.accent}
            />
          </Card>
        )}

        {/* Every account links one email and one phone number. */}
        <Card>
          <IdentityRow kind="email" current={session.user.email ?? null} />
          <IdentityRow kind="phone" current={session.user.phone || null} />
        </Card>

        {couple && (
          <IconTileRow
            icon="📤"
            label="Export our data"
            value={exporting ? 'Preparing…' : 'JSON'}
            onPress={runExport}
          />
        )}
      </View>

      {couple && (
        <View style={styles.group}>
          {couple.status === 'active' && (
            <IconTileRow icon="🕯️" label="End of Story…" tone="danger" onPress={confirmEndOfStory} />
          )}
          {couple.status === 'last_chapter' &&
            (isInitiator ? (
              <IconTileRow
                icon="🤍"
                label={withdrawEnd.isPending ? '…' : 'Change of heart — stay together'}
                onPress={() => withdrawEnd.mutate()}
              />
            ) : (
              <Card>
                <Text style={styles.mutedLine}>
                  Your Last Chapter is under way. Only {partner?.display_name ?? 'your person'} can
                  withdraw it.
                </Text>
              </Card>
            ))}
        </View>
      )}

      <View style={styles.signOutWrap}>
        <Button title="Sign out" onPress={confirmSignOut} variant="ghost" />
      </View>
    </Screen>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    header: {
      alignItems: 'center',
      gap: space.sm,
      paddingTop: space.sm,
      paddingBottom: space.xs,
    },
    avatarPress: {
      alignItems: 'center',
      gap: space.sm,
    },
    avatarRing: {
      padding: space.xs,
      borderRadius: radius.pill,
      backgroundColor: palette.surface,
    },
    avatarHint: {
      ...typeScale.label,
      color: palette.accent,
    },
    namePress: {
      paddingVertical: space.xs,
    },
    name: {
      ...typeScale.title,
      color: palette.ink,
      textAlign: 'center',
    },
    nameInput: {
      ...typeScale.title,
      color: palette.ink,
      textAlign: 'center',
      minWidth: 180,
      paddingVertical: space.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: palette.line,
    },
    relationship: {
      ...typeScale.caption,
      color: palette.muted,
      textAlign: 'center',
    },
    group: {
      gap: space.sm,
    },
    accentRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: space.sm,
    },
    mutedLine: {
      ...typeScale.caption,
      color: palette.muted,
      lineHeight: 19,
    },
    pressed: {
      opacity: 0.8,
    },
    signOutWrap: {
      marginTop: space.sm,
    },
  });
