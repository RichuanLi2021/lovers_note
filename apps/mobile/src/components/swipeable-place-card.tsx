import { useRef, type PropsWithChildren } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';

import { BellIcon, TrashIcon } from '@/components/icons';
import { space, type Palette } from '@/constants/palette';
import { useThemedStyles } from '@/lib/theme';

/** Dragged this many times past the actions pane ≈ "all the way" → delete. */
const FULL_SWIPE_PROGRESS = 2.6;

type SwipeableCardProps = PropsWithChildren<{
  onRemind: () => void;
  onDelete: () => void;
  /** 'vertical' stacks bell over trash (plan cards); 'horizontal' sits them side by side (to-dos). */
  layout?: 'vertical' | 'horizontal';
  /** To-dos can only be deleted by whoever created them. */
  canDelete?: boolean;
  /** Visited places have nothing to be reminded about — delete only. */
  canRemind?: boolean;
  remindLabel?: string;
  deleteLabel?: string;
}>;

/**
 * iOS-style swipe-left revealing an orange remind action and a red delete.
 * Dragging all the way across deletes directly — but only when deletion is
 * actually permitted.
 */
export function SwipeablePlaceCard({
  children,
  onRemind,
  onDelete,
  layout = 'vertical',
  canDelete = true,
  canRemind = true,
  remindLabel = 'Add a reminder',
  deleteLabel = 'Delete',
}: SwipeableCardProps) {
  const styles = useThemedStyles(createStyles);
  const swipeableRef = useRef<Swipeable>(null);
  const firedFullSwipe = useRef(false);

  const close = () => swipeableRef.current?.close();

  const renderRightActions = (progress: Animated.AnimatedInterpolation<number>) => {
    // Full-swipe-to-delete: progress is measured against the actions pane
    // width, so values well past 1 mean the card was dragged across.
    if (canDelete) {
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
    }

    return (
      <View style={[styles.actions, layout === 'horizontal' && styles.actionsRow]}>
        {canRemind && (
          <Pressable
            style={[styles.circle, styles.circleRemind]}
            onPress={() => {
              close();
              onRemind();
            }}
            accessibilityRole="button"
            accessibilityLabel={remindLabel}>
            <BellIcon size={18} color="#FFFFFF" />
          </Pressable>
        )}
        {canDelete && (
          <Pressable
            style={[styles.circle, styles.circleDelete]}
            onPress={() => {
              close();
              onDelete();
            }}
            accessibilityRole="button"
            accessibilityLabel={deleteLabel}>
            <TrashIcon size={18} color="#FFFFFF" />
          </Pressable>
        )}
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

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    actions: {
      width: 88,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.md - 1,
    },
    actionsRow: {
      flexDirection: 'row',
      width: 112,
      paddingLeft: space.sm,
    },
    circle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: 'center',
      justifyContent: 'center',
    },
    circleRemind: {
      backgroundColor: palette.alarm,
    },
    circleDelete: {
      backgroundColor: palette.danger,
    },
  });
