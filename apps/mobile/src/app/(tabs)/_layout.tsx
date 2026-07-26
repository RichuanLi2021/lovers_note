import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckCircleIcon, HeartIcon, PhotoIcon, PlanIcon, UserIcon } from '@/components/icons';
import { PlanCategoryIcon } from '@/components/plan-category-icon';
import { elevation, radius, space, type Palette } from '@/constants/palette';
import { usePlansStore } from '@/lib/plans-store';
import { useTheme, useThemedStyles } from '@/lib/theme';

type IconProps = { color: string; size?: number };
type IconComponent = (p: IconProps) => React.ReactElement;

const ICONS: Record<string, IconComponent> = {
  index: ({ color, size }) => <HeartIcon color={color} size={size} />,
  places: ({ color, size }) => <PlanIcon color={color} size={size} />,
  todos: ({ color, size }) => <CheckCircleIcon color={color} size={size} />,
  moments: ({ color, size }) => <PhotoIcon color={color} size={size} />,
  me: ({ color, size }) => <UserIcon color={color} size={size} />,
};

const LABELS: Record<string, string> = {
  index: 'Home',
  places: 'Plans',
  todos: 'To-Do',
  moments: 'Moments',
  me: 'Me',
};

function FloatingTabBar({ state, navigation }: BottomTabBarProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const planCategory = usePlansStore((s) => s.category);

  const routes = state.routes.filter((route) => ICONS[route.name]);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.barWrap, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
      <View style={styles.bar}>
        {routes.map((route) => {
          const activeRoute = state.routes[state.index];
          const focused = activeRoute.key === route.key;
          const Icon = ICONS[route.name];
          const label = LABELS[route.name] ?? route.name;
          const tint = focused ? palette.onAccent : palette.tabInactive;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  navigation.navigate(route.name);
                }
              }}
              style={({ pressed }) => [
                styles.item,
                focused && styles.itemActive,
                pressed && !focused && styles.pressed,
              ]}>
              {/* Plans mirrors the category picked in its title dropdown. */}
              {route.name === 'places' ? (
                <PlanCategoryIcon category={planCategory} color={tint} size={20} />
              ) : (
                <Icon color={tint} size={20} />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { palette } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: palette.page },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="places" options={{ title: 'Plans' }} />
      <Tabs.Screen name="todos" options={{ title: 'To-Do' }} />
      <Tabs.Screen name="moments" options={{ title: 'Moments' }} />
      <Tabs.Screen name="me" options={{ title: 'Me' }} />
      {/* Reached from the Zone summary — a screen, not a tab. */}
      <Tabs.Screen name="preferences" options={{ href: null }} />
    </Tabs>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    barWrap: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: space.lg,
      backgroundColor: 'transparent',
    },
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      backgroundColor: palette.surface,
      borderRadius: radius.hero,
      paddingVertical: space.sm + 2,
      paddingHorizontal: space.sm,
      ...elevation.md,
    },
    item: {
      alignItems: 'center',
      justifyContent: 'center',
      width: 44,
      height: 44,
      borderRadius: radius.pill,
    },
    itemActive: {
      backgroundColor: palette.accent,
    },
    pressed: {
      opacity: 0.6,
    },
  });
