/**
 * Proposal-04 tokens, now in two schemes — three colors with jobs, the rest
 * stay quiet: cherry acts · pink loves · blue plans.
 * Access via useTheme()/useThemedStyles() from '@/lib/theme'.
 */
export const lightPalette = {
  bg: '#FFFFFF',
  ink: '#1B1820',
  muted: '#8A8490',
  line: '#EFECEF',
  cherry: '#B3264A',
  pink: '#EE7EA6',
  blue: '#46759E',
  blush: '#F8ECEF',
  bluefill: '#EEF3F8',
  tabInactive: '#B9B4BF',
  heroOverlay: 'rgba(255,255,255,0.84)',

  // Legacy aliases (older screens/components reference these names)
  card: '#FFFFFF',
  text: '#1B1820',
  border: '#EFECEF',
  primary: '#B3264A',
  primarySoft: '#F8ECEF',
  danger: '#B3264A',
  gold: '#D9A441',
};

export type Palette = typeof lightPalette;

export const darkPalette: Palette = {
  bg: '#17141A',
  ink: '#F0EDF2',
  muted: '#948D9B',
  line: '#2C2731',
  cherry: '#E0587A',
  pink: '#F094B5',
  blue: '#7BA3C9',
  blush: '#2E2230',
  bluefill: '#1E2A36',
  tabInactive: '#6F6878',
  heroOverlay: 'rgba(23,20,26,0.78)',

  card: '#201C25',
  text: '#F0EDF2',
  border: '#2C2731',
  primary: '#E0587A',
  primarySoft: '#2E2230',
  danger: '#E0587A',
  gold: '#D9A441',
};

/** Serif display face (Fraunces via expo-font) — numerals, titles, the ampersand. */
export const serif = {
  medium: 'Fraunces_500Medium',
  semibold: 'Fraunces_600SemiBold',
  italic: 'Fraunces_500Medium_Italic',
};

/**
 * One card tint for the whole app, picked by the user in Me → Card color.
 * Note: the hex lives under `hex`, not `value` — a property named `.value`
 * inside an inline style trips Reanimated's Babel plugin false-positive
 * warning ("shared value's .value inside reanimated inline style").
 */
export const CARD_COLORS: Record<string, { label: string; hex: string }> = {
  blush: { label: 'Blush', hex: '#F8ECEF' },
  sky: { label: 'Sky', hex: '#EEF3F8' },
  sand: { label: 'Sand', hex: '#F6EFE6' },
  sage: { label: 'Sage', hex: '#EDF2EC' },
};

export function cardColorValue(key: string | undefined): string {
  return (key && CARD_COLORS[key]?.hex) || CARD_COLORS.blush.hex;
}
