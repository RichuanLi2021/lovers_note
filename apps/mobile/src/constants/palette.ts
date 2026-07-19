/**
 * Proposal-04 tokens — three colors with jobs, the rest stay quiet:
 * cherry acts · pink loves · blue plans.
 */
export const palette = {
  bg: '#FFFFFF',
  ink: '#1B1820',
  muted: '#8A8490',
  line: '#EFECEF',
  cherry: '#B3264A',
  pink: '#EE7EA6',
  blue: '#46759E',
  blush: '#F8ECEF',
  bluefill: '#EEF3F8',

  // Legacy aliases (older screens/components reference these names)
  card: '#FFFFFF',
  text: '#1B1820',
  border: '#EFECEF',
  primary: '#B3264A',
  primarySoft: '#F8ECEF',
  danger: '#B3264A',
  gold: '#D9A441',
};

/** Serif display face (Fraunces via expo-font) — numerals, titles, the ampersand. */
export const serif = {
  medium: 'Fraunces_500Medium',
  semibold: 'Fraunces_600SemiBold',
  italic: 'Fraunces_500Medium_Italic',
};

/** One card tint for the whole app, picked by the user in Me → Card color. */
export const CARD_COLORS: Record<string, { label: string; value: string }> = {
  blush: { label: 'Blush', value: '#F8ECEF' },
  sky: { label: 'Sky', value: '#EEF3F8' },
  sand: { label: 'Sand', value: '#F6EFE6' },
  sage: { label: 'Sage', value: '#EDF2EC' },
};

export function cardColorValue(key: string | undefined): string {
  return (key && CARD_COLORS[key]?.value) || CARD_COLORS.blush.value;
}
