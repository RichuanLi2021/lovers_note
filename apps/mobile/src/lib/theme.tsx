import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { useColorScheme } from 'react-native';

import { buildPalette, type AccentName, type Palette } from '@/constants/palette';

export type ThemeMode = 'system' | 'light' | 'dark';

const MODE_KEY = 'ln-theme-mode';
const ACCENT_KEY = 'ln-theme-accent';

type ThemeState = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  accent: AccentName;
  setAccent: (accent: AccentName) => void;
  isDark: boolean;
  palette: Palette;
};

const ThemeContext = createContext<ThemeState>({
  mode: 'system',
  setMode: () => {},
  accent: 'sky',
  setAccent: () => {},
  isDark: false,
  palette: buildPalette('sky', false),
});

export function ThemeProvider({ children }: PropsWithChildren) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [accent, setAccentState] = useState<AccentName>('sky');

  useEffect(() => {
    AsyncStorage.multiGet([MODE_KEY, ACCENT_KEY]).then((entries) => {
      for (const [key, value] of entries) {
        if (key === MODE_KEY && (value === 'light' || value === 'dark' || value === 'system')) {
          setModeState(value);
        }
        if (key === ACCENT_KEY && (value === 'violet' || value === 'sky' || value === 'amber')) {
          setAccentState(value);
        }
      }
    });
  }, []);

  const setMode = (next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(MODE_KEY, next).catch(() => {});
  };

  const setAccent = (next: AccentName) => {
    setAccentState(next);
    AsyncStorage.setItem(ACCENT_KEY, next).catch(() => {});
  };

  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const palette = useMemo(() => buildPalette(accent, isDark), [accent, isDark]);

  const value = useMemo(
    () => ({ mode, setMode, accent, setAccent, isDark, palette }),
    [mode, accent, isDark, palette]
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/**
 * Themed StyleSheet factory: `const styles = useThemedStyles(createStyles)`
 * where `createStyles = (palette: Palette) => StyleSheet.create({...})`
 * sits at module level. Styles rebuild only when the theme changes.
 */
export function useThemedStyles<T>(factory: (palette: Palette) => T): T {
  const { palette } = useTheme();
  return useMemo(() => factory(palette), [factory, palette]);
}
