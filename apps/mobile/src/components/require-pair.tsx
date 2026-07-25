import { StyleSheet, Text } from 'react-native';

import { Card } from '@/components/ui';
import { type Palette } from '@/constants/palette';
import { useThemedStyles } from '@/lib/theme';

/** Shown on feature tabs while the user hasn't paired yet. */
export function RequirePair({ feature }: { feature: string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Card>
      <Text style={styles.icon}>🔒</Text>
      <Text style={styles.title}>{feature} unlocks when you pair</Text>
      <Text style={styles.body}>
        Head to the Zone tab and invite your person — everything here is built for the two of
        you.
      </Text>
    </Card>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  icon: {
    fontSize: 28,
    textAlign: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: palette.text,
    textAlign: 'center',
  },
  body: {
    fontSize: 14,
    color: palette.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
