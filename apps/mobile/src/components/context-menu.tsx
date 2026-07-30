import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { elevation, radius, space, type as typeScale, type Palette } from '@/constants/palette';
import { useThemedStyles } from '@/lib/theme';

export type MenuAnchor = { x: number; y: number; width: number; height: number };

export type MenuItem = {
  label: string;
  /** A line icon from '@/components/icons', matching the tab bar's style. */
  icon?: ReactNode;
  destructive?: boolean;
  onPress: () => void;
};

const MENU_WIDTH = 132;
const ITEM_HEIGHT = 42;

/**
 * iOS-style long-press menu that appears on the row itself rather than as a
 * system alert. Flips above the anchor when there isn't room below.
 */
export function ContextMenu({
  visible,
  anchor,
  items,
  onClose,
}: {
  visible: boolean;
  anchor: MenuAnchor | null;
  items: MenuItem[];
  onClose: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { width: screenW, height: screenH } = useWindowDimensions();

  if (!anchor) return null;

  const menuHeight = items.length * ITEM_HEIGHT + space.xs * 2;
  const below = anchor.y + anchor.height + space.sm;
  const flip = below + menuHeight > screenH - space.xxl;
  const top = flip ? Math.max(space.xxl, anchor.y - menuHeight - space.sm) : below;
  // Keep the menu on screen, nudged toward the row's left edge.
  const left = Math.min(Math.max(space.lg, anchor.x + space.md), screenW - MENU_WIDTH - space.lg);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Dismiss menu">
        <View style={[styles.menu, { top, left }]}>
          {items.map((item, i) => (
            <Pressable
              key={item.label}
              onPress={() => {
                onClose();
                item.onPress();
              }}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              style={({ pressed }) => [
                styles.item,
                i > 0 && styles.itemDivided,
                pressed && styles.itemPressed,
              ]}>
              {item.icon ? <View style={styles.icon}>{item.icon}</View> : null}
              <Text style={[styles.label, item.destructive && styles.labelDestructive]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(10,12,18,0.18)',
    },
    menu: {
      position: 'absolute',
      width: MENU_WIDTH,
      backgroundColor: palette.surface,
      borderRadius: radius.control,
      paddingVertical: space.xs,
      ...elevation.lg,
    },
    item: {
      height: ITEM_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.sm,
      paddingHorizontal: space.md,
    },
    itemDivided: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: palette.line,
    },
    itemPressed: {
      backgroundColor: palette.surfaceSunken,
    },
    label: {
      ...typeScale.label,
      color: palette.ink,
    },
    labelDestructive: {
      color: palette.danger,
    },
    icon: {
      width: 18,
      alignItems: 'center',
    },
  });
