import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

/**
 * Route to a place — Apple Maps on iOS, Google Maps on Android/web.
 * Uses the couple's saved address when they've entered one; otherwise the name.
 */
export function openRoute(placeName: string, address?: string | null) {
  const q = encodeURIComponent(address?.trim() || placeName);
  const url = Platform.select({
    ios: `http://maps.apple.com/?daddr=${q}`,
    android: `google.navigation:q=${q}`,
    default: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
  });
  Linking.openURL(url).catch(() => {
    // Fall back to a plain Google Maps search if the native scheme fails.
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`);
  });
}
