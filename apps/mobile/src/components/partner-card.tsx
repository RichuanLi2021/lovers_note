import { router } from 'expo-router';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { type Palette, serif } from '@/constants/palette';
import { useThemedStyles } from '@/lib/theme';
import type { Profile } from '@/lib/types';

/** Days until the next occurrence of a birthday (0 = today 🎂). */
function daysToBirthday(isoBirthday: string): number {
  const [, m, d] = isoBirthday.slice(0, 10).split('-').map(Number);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let next = new Date(today.getFullYear(), m - 1, d);
  if (next.getTime() < today.getTime()) next = new Date(today.getFullYear() + 1, m - 1, d);
  return Math.round((next.getTime() - today.getTime()) / 86_400_000);
}

function birthdayLabel(isoBirthday: string): string {
  const [, m, d] = isoBirthday.slice(0, 10).split('-').map(Number);
  return new Date(2000, m - 1, d).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });
}

type PartnerCardProps = {
  partner: Profile;
  wishCount: number;
  visible: boolean;
  onClose: () => void;
};

/** The partner at a glance: photo, birthday, preferences, wish list. */
export function PartnerCard({ partner, wishCount, visible, onClose }: PartnerCardProps) {
  const styles = useThemedStyles(createStyles);
  const go = (push: () => void) => {
    onClose();
    push();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Avatar url={partner.avatar_url} name={partner.display_name} size={84} />
          <Text style={styles.name}>{partner.display_name}</Text>

          <View style={styles.rows}>
            <View style={styles.row}>
              <Text style={styles.rowIcon}>🎂</Text>
              <Text style={styles.rowText}>
                {partner.birthday
                  ? `${birthdayLabel(partner.birthday)} · ${
                      daysToBirthday(partner.birthday) === 0
                        ? 'today!'
                        : `in ${daysToBirthday(partner.birthday)} days`
                    }`
                  : "Birthday not set yet (they add it in Me)"}
              </Text>
            </View>

            <Pressable
              style={styles.row}
              onPress={() =>
                go(() =>
                  router.push({ pathname: '/preferences', params: { about: partner.id } })
                )
              }>
              <Text style={styles.rowIcon}>📔</Text>
              <Text style={styles.rowText}>Preferences</Text>
              <Text style={styles.rowChevron}>›</Text>
            </Pressable>

            <Pressable
              style={styles.row}
              onPress={() =>
                go(() => router.push({ pathname: '/places', params: { tab: 'want_to_go' } }))
              }>
              <Text style={styles.rowIcon}>🎁</Text>
              <Text style={styles.rowText}>
                Wish List{wishCount > 0 ? ` · ${wishCount} ${wishCount === 1 ? 'place' : 'places'}` : ''}
              </Text>
              <Text style={styles.rowChevron}>›</Text>
            </Pressable>
          </View>

          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={styles.close}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(27, 24, 32, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  card: {
    alignSelf: 'stretch',
    backgroundColor: palette.bg,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  name: {
    fontFamily: serif.medium,
    fontSize: 24,
    color: palette.ink,
  },
  rows: {
    alignSelf: 'stretch',
    marginTop: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.line,
  },
  rowIcon: {
    fontSize: 16,
  },
  rowText: {
    flex: 1,
    fontSize: 14.5,
    color: palette.ink,
  },
  rowChevron: {
    fontSize: 16,
    color: palette.muted,
  },
  close: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.muted,
    padding: 6,
  },
});
