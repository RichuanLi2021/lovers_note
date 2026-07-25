import { LinearGradient } from 'expo-linear-gradient';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';

import { HeartIcon, NavArrowIcon } from '@/components/icons';
import type { Palette } from '@/constants/palette';
import { openRoute } from '@/lib/maps';
import { useTheme, useThemedStyles } from '@/lib/theme';
import type { CouplePlace } from '@/lib/types';

type PhotoCardProps = {
  entry: CouplePlace;
  tint: string;
  height?: number;
  myStars?: number;
  /** Couple rating (0–5) shown as a heart row under the name (Visited tab). */
  hearts?: number;
  /** Replaces the default status text (e.g. "Proposed · waiting for Lily"). */
  statusOverride?: string;
  onPress?: () => void;
  /** Long-press hook for drag-to-reorder; also shows the ≡ grip. */
  onGripLongPress?: () => void;
  dragging?: boolean;
};

/**
 * The one card style: the photo IS the card, info held up by a bottom
 * gradient. Places without a photo sit on the couple's chosen tint.
 */
export function PhotoCard({
  entry,
  tint,
  height = 108,
  myStars,
  hearts,
  statusOverride,
  onPress,
  onGripLongPress,
  dragging,
}: PhotoCardProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const hasPhoto = !!entry.photo_url;
  const inkColor = hasPhoto ? '#FFFFFF' : palette.ink;
  const softColor = hasPhoto ? 'rgba(255,255,255,0.85)' : palette.muted;

  const meta = [entry.places.category, statusOverride ?? statusText(entry, myStars)]
    .filter(Boolean)
    .join(' · ');

  const body = (
    <>
      {hasPhoto && (
        <LinearGradient
          colors={['rgba(27,24,32,0)', 'rgba(27,24,32,0.64)']}
          style={StyleSheet.absoluteFill}
        />
      )}
      {onGripLongPress && (
        <Pressable onLongPress={onGripLongPress} hitSlop={10} style={styles.grip}>
          <Text style={[styles.gripGlyph, { color: softColor }]}>≡</Text>
        </Pressable>
      )}
      <View style={styles.info}>
        <Text numberOfLines={1} style={[styles.name, { color: inkColor }]}>
          {entry.places.name}
        </Text>
        {typeof hearts === 'number' && (
          <View style={styles.heartsUnderName}>
            {[1, 2, 3, 4, 5].map((n) => (
              <HeartIcon
                key={n}
                size={13}
                color={n <= hearts ? palette.pink : softColor}
                filled={n <= hearts}
                strokeWidth={1.4}
              />
            ))}
          </View>
        )}
        <View style={styles.metaRow}>
          <Text numberOfLines={1} style={[styles.meta, { color: softColor }]}>
            {meta}
          </Text>
          {entry.status === 'been_there' && !!myStars && (
            <View style={styles.hearts}>
              {[1, 2, 3, 4, 5].map((n) => (
                <HeartIcon
                  key={n}
                  size={12}
                  color={n <= myStars ? palette.pink : softColor}
                  filled={n <= myStars}
                  strokeWidth={1.4}
                />
              ))}
            </View>
          )}
        </View>
      </View>
      <Pressable
        onPress={() => openRoute(entry.places.name, entry.address)}
        hitSlop={10}
        style={styles.routeArrow}>
        <NavArrowIcon size={19} color={hasPhoto ? '#FFFFFF' : palette.blue} />
      </Pressable>
    </>
  );

  return (
    <Pressable
      onPress={onPress}
      style={[styles.card, { height, backgroundColor: tint }, dragging && styles.dragging]}>
      {hasPhoto ? (
        <ImageBackground source={{ uri: entry.photo_url! }} style={styles.fill}>
          {body}
        </ImageBackground>
      ) : (
        <View style={styles.fill}>{body}</View>
      )}
    </Pressable>
  );
}

function statusText(entry: CouplePlace, myStars?: number): string {
  if (entry.status === 'pending') return 'Proposed';
  if (entry.visit_count > 0) return myStars ? '' : 'To be rated';
  return 'New! To explore';
}

const createStyles = (palette: Palette) => StyleSheet.create({
  card: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  fill: {
    flex: 1,
  },
  info: {
    position: 'absolute',
    left: 14,
    right: 44,
    bottom: 11,
    gap: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '650' as never,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  meta: {
    fontSize: 11.5,
    flexShrink: 1,
  },
  hearts: {
    flexDirection: 'row',
    gap: 2,
  },
  heartsUnderName: {
    flexDirection: 'row',
    gap: 2.5,
    marginTop: 1,
    marginBottom: 1,
  },
  grip: {
    position: 'absolute',
    top: 8,
    right: 12,
    zIndex: 2,
  },
  gripGlyph: {
    fontSize: 16,
    letterSpacing: 1,
  },
  routeArrow: {
    position: 'absolute',
    right: 13,
    bottom: 13,
    zIndex: 2,
  },
  dragging: {
    opacity: 0.9,
    transform: [{ scale: 1.02 }],
  },
});
