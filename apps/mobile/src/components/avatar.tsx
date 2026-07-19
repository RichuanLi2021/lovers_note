import { Image, StyleSheet, Text, View } from 'react-native';

import { palette, serif } from '@/constants/palette';

/** Profile photo circle with an initial-letter fallback. */
export function Avatar({
  url,
  name,
  size = 44,
}: {
  url: string | null | undefined;
  name: string | null | undefined;
  size?: number;
}) {
  const radius = size / 2;
  if (url) {
    return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: radius }} />;
  }
  return (
    <View style={[styles.fallback, { width: size, height: size, borderRadius: radius }]}>
      <Text style={[styles.initial, { fontSize: size * 0.42 }]}>
        {(name ?? '?').slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: palette.blush,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: serif.medium,
    color: palette.cherry,
  },
});
