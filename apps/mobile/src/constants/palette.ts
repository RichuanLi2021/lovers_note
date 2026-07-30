/**
 * Design tokens.
 *
 * One accent ramp drives every surface, border, and state; `warm` is the
 * single counterweight hue (streaks, celebration). The couple picks the
 * accent family in Me → Theme, so all three ship.
 *
 * Legacy names (cherry/pink/blue/blush/bluefill/gold…) are kept as aliases
 * onto the ramp so screens keep compiling while they migrate to the
 * semantic names.
 */

export type AccentName = 'violet' | 'sky' | 'amber';

type Ramp = {
  a600: string;
  a500: string;
  a400: string;
  a100: string;
  a050: string;
  gradient: readonly [string, string, string];
  warm: string;
  warm100: string;
};

const RAMPS: Record<AccentName, { light: Ramp; dark: Ramp }> = {
  violet: {
    light: {
      a600: '#6B4EF2',
      a500: '#7C5CFA',
      a400: '#9B83FB',
      a100: '#ECE7FE',
      a050: '#F5F2FF',
      gradient: ['#7C5CFA', '#A78BFA', '#F0ABFC'],
      warm: '#FF8A4C',
      warm100: '#FFEADE',
    },
    dark: {
      a600: '#8B72FF',
      a500: '#9B83FB',
      a400: '#7C5CFA',
      a100: '#2A2340',
      a050: '#211C33',
      gradient: ['#6B4EF2', '#8B72FF', '#C77DFF'],
      warm: '#FF9F6B',
      warm100: '#3A2519',
    },
  },
  sky: {
    light: {
      a600: '#0E7FD4',
      a500: '#1F92E8',
      a400: '#63B4F2',
      a100: '#E0F0FD',
      a050: '#F0F8FF',
      gradient: ['#1F92E8', '#56C1F0', '#A5E8F5'],
      warm: '#FF9F43',
      warm100: '#FFEFDC',
    },
    dark: {
      a600: '#3AA5F0',
      a500: '#63B4F2',
      a400: '#1F92E8',
      a100: '#12314A',
      a050: '#0F2739',
      gradient: ['#0E7FD4', '#3AA5F0', '#7FD8F0'],
      warm: '#FFB05C',
      warm100: '#3A2A16',
    },
  },
  amber: {
    light: {
      a600: '#E2661A',
      a500: '#F97B26',
      a400: '#FCA55F',
      a100: '#FFEADB',
      a050: '#FFF6F0',
      gradient: ['#F97B26', '#FCA55F', '#FFD9A0'],
      warm: '#6B4EF2',
      warm100: '#ECE7FE',
    },
    dark: {
      a600: '#FF8A3D',
      a500: '#FCA55F',
      a400: '#F97B26',
      a100: '#40230F',
      a050: '#331C0D',
      gradient: ['#E2661A', '#FF8A3D', '#FFC178'],
      warm: '#9B83FB',
      warm100: '#2A2340',
    },
  },
};

/**
 * Neutrals. White ground, quiet greys — separation comes from whitespace and
 * flat tinted fills, not from elevation. `muted` clears WCAG AA (was 3.63:1).
 */
const NEUTRAL = {
  light: {
    page: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceSunken: '#F4F5F7', // search fields, quiet tiles, inactive fills
    ink: '#12141A',
    ink2: '#454B57',
    muted: '#6C7280', // 5.2:1 on white
    line: '#EDEFF3',
    tabInactive: '#9AA1AE',
    onAccent: '#FFFFFF',
    heroOverlay: 'rgba(255,255,255,0.88)',
    scrim: 'rgba(10,12,18,0.55)',
    // Swipe actions read the same in every theme: orange remind, red delete.
    alarm: '#E8720C',
  },
  dark: {
    page: '#0F1116',
    surface: '#171A21',
    surfaceSunken: '#1D212A',
    ink: '#F3F5F9',
    ink2: '#C8CEDA',
    muted: '#98A0AF',
    line: '#242933',
    tabInactive: '#6B7383',
    onAccent: '#FFFFFF',
    heroOverlay: 'rgba(15,17,22,0.86)',
    scrim: 'rgba(4,6,10,0.6)',
    alarm: '#F5883A',
  },
};

export function buildPalette(accent: AccentName, isDark: boolean) {
  const ramp = RAMPS[accent][isDark ? 'dark' : 'light'];
  const n = NEUTRAL[isDark ? 'dark' : 'light'];

  return {
    // ── semantic ──────────────────────────────────────────────────────
    page: n.page,
    surface: n.surface,
    surfaceSunken: n.surfaceSunken,
    ink: n.ink,
    ink2: n.ink2,
    muted: n.muted,
    line: n.line,
    tabInactive: n.tabInactive,
    onAccent: n.onAccent,
    heroOverlay: n.heroOverlay,
    scrim: n.scrim,
    alarm: n.alarm,

    // ── accent ramp ───────────────────────────────────────────────────
    accent: ramp.a600,
    accentStrong: ramp.a600,
    accentMid: ramp.a500,
    accentSoft: ramp.a400,
    accentTint: ramp.a100,
    accentWash: ramp.a050,
    gradient: ramp.gradient,
    warm: ramp.warm,
    warmTint: ramp.warm100,

    // ── legacy aliases (screens migrate off these gradually) ──────────
    bg: n.page,
    cherry: ramp.a600,
    pink: ramp.a500,
    blue: ramp.a600,
    blush: ramp.a050,
    bluefill: ramp.a100,
    card: n.surface,
    text: n.ink,
    border: n.line,
    primary: ramp.a600,
    primarySoft: ramp.a050,
    danger: isDark ? '#FF8A7A' : '#C2341B',
    gold: ramp.warm,
  };
}

export type Palette = ReturnType<typeof buildPalette>;

export const lightPalette = buildPalette('sky', false);
export const darkPalette = buildPalette('sky', true);

/** Corner radii — four values, replacing the fourteen that existed. */
export const radius = {
  sm: 10,
  control: 15,
  card: 20,
  hero: 26,
  pill: 999,
} as const;

/** Spacing rhythm. 18 is the screen gutter, 13 the gap between cards. */
export const space = {
  xs: 4,
  sm: 8,
  md: 13,
  lg: 18,
  xl: 26,
  xxl: 34,
} as const;

/** Type scale — eight sizes replacing twenty-eight ad-hoc values. */
export const type = {
  display: { fontSize: 46, fontWeight: '800' as const, letterSpacing: -1.6 },
  title: { fontSize: 21, fontWeight: '800' as const, letterSpacing: -0.5 },
  heading: { fontSize: 17, fontWeight: '700' as const, letterSpacing: -0.2 },
  body: { fontSize: 15, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, fontWeight: '600' as const },
  label: { fontSize: 13.5, fontWeight: '600' as const },
  caption: { fontSize: 12, fontWeight: '400' as const },
  micro: { fontSize: 10.5, fontWeight: '700' as const, letterSpacing: 1.1 },
} as const;

/**
 * Elevation is deliberately scarce. `none` is the default for content —
 * whitespace does the separating. `sm` is for photo cards that need to lift
 * off white; `md` only for genuinely floating chrome (the tab bar, modals).
 */
export const elevation = {
  none: {},
  sm: {
    shadowColor: '#0B0E16',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  md: {
    shadowColor: '#0B0E16',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  lg: {
    shadowColor: '#0B0E16',
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
} as const;

/**
 * Kept for API compatibility, now a no-op: colored glows under buttons read
 * as over-design against a white ground.
 */
export function accentGlow(_color: string) {
  return {};
}

/** Serif kept for exactly one thing: the day-count numeral. */
export const serif = {
  medium: 'Fraunces_500Medium',
  semibold: 'Fraunces_600SemiBold',
  italic: 'Fraunces_500Medium_Italic',
};

/**
 * Per-couple card tint. Each key now carries a dark variant — the old
 * version was light-only, so dark mode painted white text on near-white.
 */
export const CARD_COLORS: Record<string, { label: string; hex: string; dark: string }> = {
  blush: { label: 'Blush', hex: '#F3EFFE', dark: '#272138' },
  sky: { label: 'Sky', hex: '#E9F2FC', dark: '#16283A' },
  sand: { label: 'Sand', hex: '#FBF0E6', dark: '#33261A' },
  sage: { label: 'Sage', hex: '#EAF3EC', dark: '#182C21' },
};

export function cardColorValue(key: string | undefined, isDark = false): string {
  const entry = (key && CARD_COLORS[key]) || CARD_COLORS.blush;
  return isDark ? entry.dark : entry.hex;
}

/** Accent options offered in Me → Theme. */
export const ACCENTS: { key: AccentName; label: string; swatch: string }[] = [
  { key: 'violet', label: 'Violet', swatch: '#7C5CFA' },
  { key: 'sky', label: 'Sky', swatch: '#1F92E8' },
  { key: 'amber', label: 'Amber', swatch: '#F97B26' },
];
