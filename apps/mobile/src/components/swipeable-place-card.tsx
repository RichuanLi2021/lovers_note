import { useRef, type PropsWithChildren } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';

import { BellIcon, TrashIcon } from '@/components/icons';
import { type Palette } from '@/constants/palette';
import { useThemedStyles } from '@/lib/theme';

const ACTIONS_WIDTH = 88;
/** Dragged this many times past the actions pane ≈ "all the way" → delete. */
const FULL_SWIPE_PROGRESS = 2.6;

type SwipeablePlaceCardProps = PropsWithChildren<{
  onRemind: () => void;
  onDelete: () => void;
}>;

/**
 * iOS-style swipe-left on a place card, but with the two actions stacked
 * vertically: bell (add a To-Do reminder) on top, trash (delete) below.
 * Dragging all the way across deletes directly.
 */
export function SwipeablePlaceCard({ children, onRemind, onDelete }: SwipeablePlaceCardProps) {
  const styles = useThemedStyles(createStyles);
  const swipeableRef = useRef<Swipeable>(null);
  const firedFullSwipe = useRef(false);

  const close = () => swipeableRef.current?.close();

  const renderRightActions = (progress: Animated.AnimatedInterpolation<number>) => {
    // Full-swipe-to-delete: progress is measured against the actions pane
    // width, so values well past 1 mean the card was dragged across.
    const maybeListenable = progress as unknown as {
      addListener?: (cb: (state: { value: number }) => void) => string;
    };
    maybeListenable.addListener?.(({ value }) => {
      if (value >= FULL_SWIPE_PROGRESS && !firedFullSwipe.current) {
        firedFullSwipe.current = true;
        close();
        onDelete();
      }
    });

    return (
      <View style={styles.actions}>
        <Pressable
          style={[styles.circle, styles.circleRemind]}
          onPress={() => {
            close();
            onRemind();
          }}
          accessibilityLabel="Add a reminder">
          <BellIcon size={18} color="#FFFFFF" />
        </Pressable>
        <Pressable
          style={[styles.circle, styles.circleDelete]}
          onPress={() => {
            close();
            onDelete();
          }}
          accessibilityLabel="Delete place">
          <TrashIcon size={18} color="#FFFFFF" />
        </Pressable>
      </View>
    );
  };

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      onSwipeableClose={() => {
        firedFullSwipe.current = false;
      }}
      rightThreshold={36}
      overshootRight
      friction={1.6}>
      {children}
    </Swipeable>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  actions: {
    width: ACTIONS_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  circle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleRemind: {
    backgroundColor: palette.blue,
  },
  circleDelete: {
    backgroundColor: palette.cherry,
  },
});
