import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

// Expo Go can't do remote push (SDK 53+) and its expo-notifications module
// throws at import time on Android — so the library is loaded lazily, and
// only outside Expo Go.
const isExpoGo = Constants.executionEnvironment === 'storeClient';

/**
 * Register this device for partner-action pushes and store the token.
 * Fails soft everywhere: Expo Go, web, simulators, denied permission, or a
 * project not yet configured for push (needs an EAS projectId + FCM/APNs
 * credentials) simply skip registration — the app works fine without it.
 */
export async function registerPushToken(userId: string): Promise<void> {
  try {
    if (Platform.OS === 'web' || isExpoGo) return;

    const Device = await import('expo-device');
    if (!Device.isDevice) return;

    const Notifications = await import('expo-notifications');
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });

    const { status: existing } = await Notifications.getPermissionsAsync();
    let status = existing;
    if (existing !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Lovers Note',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const token = (
      await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)
    ).data;

    await supabase.from('push_tokens').upsert({
      token,
      user_id: userId,
      platform: Platform.OS,
      updated_at: new Date().toISOString(),
    });
  } catch (e) {
    // Expected until EAS push credentials are configured — never block the app.
    console.warn('Push registration skipped:', e instanceof Error ? e.message : e);
  }
}
