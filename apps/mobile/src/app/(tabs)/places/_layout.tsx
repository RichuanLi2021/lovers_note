import { Stack } from 'expo-router';

import { useTheme } from '@/lib/theme';

/** Stack inside the Places tab — the tab bar stays visible at every depth. */
export default function PlacesLayout() {
  const { palette } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.bg },
      }}
    />
  );
}
