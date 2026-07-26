import {
  Fraunces_500Medium,
  Fraunces_500Medium_Italic,
  Fraunces_600SemiBold,
  useFonts,
} from '@expo-google-fonts/fraunces';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useCouple } from '@/hooks/use-couple';
import { useCoupleRealtime } from '@/hooks/use-realtime';
import { AuthProvider, useAuth } from '@/lib/auth';
import { registerPushToken } from '@/lib/notifications';
import { ThemeProvider, useTheme } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

// Without these, staleTime defaults to 0: every tab switch refetches, re-signs
// every storage URL, and re-downloads every photo.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      gcTime: 30 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function RootNavigator() {
  const { palette, isDark } = useTheme();
  const { session, loading } = useAuth();
  const couple = useCouple();
  const [fontsLoaded] = useFonts({
    Fraunces_500Medium,
    Fraunces_500Medium_Italic,
    Fraunces_600SemiBold,
  });

  // Live partner sync + device push registration (both fail soft).
  useCoupleRealtime(couple.data?.id);
  useEffect(() => {
    if (session?.user.id) registerPushToken(session.user.id);
  }, [session?.user.id]);

  // Hold the splash until fonts, auth state, and pairing state are known,
  // so the guards below route to the right screen on first render.
  const booting = loading || !fontsLoaded || (!!session && couple.isLoading);

  useEffect(() => {
    if (!booting) {
      SplashScreen.hideAsync();
    }
  }, [booting]);

  if (booting) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: palette.bg,
        }}>
        <ActivityIndicator color={palette.cherry} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.bg },
        }}>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        {/* Tabs are the main app for every signed-in user; each screen renders
            its own limited state until the user pairs. */}
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
