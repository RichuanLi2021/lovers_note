import { Tabs } from 'expo-router';

import {
  CheckCircleIcon,
  HeartIcon,
  MapPinIcon,
  PhotoIcon,
  UserIcon,
} from '@/components/icons';
import { useTheme } from '@/lib/theme';

export default function TabsLayout() {
  const { palette } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.cherry,
        tabBarInactiveTintColor: palette.tabInactive,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: palette.bg,
          borderTopColor: palette.line,
        },
        sceneStyle: { backgroundColor: palette.bg },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Zone', tabBarIcon: ({ color }) => <HeartIcon color={color} /> }}
      />
      <Tabs.Screen
        name="places"
        options={{ title: 'Places', tabBarIcon: ({ color }) => <MapPinIcon color={color} /> }}
      />
      <Tabs.Screen
        name="todos"
        options={{ title: 'To-Do', tabBarIcon: ({ color }) => <CheckCircleIcon color={color} /> }}
      />
      <Tabs.Screen
        name="moments"
        options={{ title: 'Moments', tabBarIcon: ({ color }) => <PhotoIcon color={color} /> }}
      />
      <Tabs.Screen
        name="me"
        options={{ title: 'Me', tabBarIcon: ({ color }) => <UserIcon color={color} /> }}
      />
      {/* Reached from the Zone summary — a screen, not a tab. */}
      <Tabs.Screen name="preferences" options={{ href: null }} />
    </Tabs>
  );
}
