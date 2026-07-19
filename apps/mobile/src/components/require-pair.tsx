import { StyleSheet, Text } from 'react-native';

import { Card } from '@/components/ui';
import { palette } from '@/constants/palette';

/** Shown on feature tabs while the user hasn't paired yet. */
export function RequirePair({ feature }: { feature: string }) {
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

const styles = StyleSheet.create({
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
