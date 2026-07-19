import { Stack } from 'expo-router';

import { palette } from '@/constants/palette';

/** Stack inside the Places tab — the tab bar stays visible at every depth. */
export default function PlacesLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.bg },
      }}
    />
  );
}
