import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, space, type Palette } from '@/constants/palette';
import type { MomentWithUrl } from '@/hooks/use-moments';
import { useThemedStyles } from '@/lib/theme';

const ROTATE_MS = 3500;
const MAX_ITEMS = 10;

type MomentsCarouselProps = {
  moments: MomentWithUrl[];
  /** Resolve an uploader id to a display name. */
  nameFor: (userId: string) => string;
};

/**
 * The Home screen's living photo frame: auto-plays the most recent moments,
 * stamping who uploaded and when in the corner. Tap opens Moments.
 */
export function MomentsCarousel({ moments, nameFor }: MomentsCarouselProps) {
  const styles = useThemedStyles(createStyles);
  const [index, setIndex] = useState(0);

  const items = moments.filter((m) => m.url).slice(0, MAX_ITEMS);

  useEffect(() => {
    if (items.length < 2) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % items.length);
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, [items.length]);

  if (items.length === 0) return null;

  const current = items[index % items.length];
  const when = new Date(current.created_at);
  const stamp = `${nameFor(current.uploader_id)} · ${when.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })} ${when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;

  return (
    <Pressable
      onPress={() => router.push('/moments')}
      accessibilityRole="button"
      accessibilityLabel={`Recent moments. ${stamp}. Opens Moments.`}
      style={styles.frame}>
      <Image source={{ uri: current.url! }} style={styles.photo} />
      <View style={styles.stamp}>
        <Text style={styles.stampText}>{stamp}</Text>
      </View>
      {items.length > 1 && (
        <View style={styles.dots}>
          {items.map((item, i) => (
            <View key={item.id} style={[styles.dot, i === index % items.length && styles.dotOn]} />
          ))}
        </View>
      )}
    </Pressable>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    frame: {
      height: 185,
      borderRadius: radius.card,
      overflow: 'hidden',
      backgroundColor: palette.surfaceSunken,
    },
    photo: {
      width: '100%',
      height: '100%',
    },
    stamp: {
      position: 'absolute',
      right: space.sm + 2,
      bottom: space.sm + 2,
      backgroundColor: 'rgba(10,12,18,0.55)',
      borderRadius: radius.pill,
      paddingHorizontal: space.sm + 2,
      paddingVertical: space.xs + 1,
    },
    stampText: {
      fontSize: 10.5,
      fontWeight: '600',
      color: '#FFFFFF',
    },
    dots: {
      position: 'absolute',
      left: space.sm + 2,
      bottom: space.sm + 4,
      flexDirection: 'row',
      gap: space.xs,
    },
    dot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: 'rgba(255,255,255,0.5)',
    },
    dotOn: {
      backgroundColor: '#FFFFFF',
    },
  });
