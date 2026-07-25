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

import { darkPalette, lightPalette, type Palette } from '@/constants/palette';

export type ThemeMode = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'ln-theme-mode';

type ThemeState = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  isDark: boolean;
  palette: Palette;
};

const ThemeContext = createContext<ThemeState>({
  mode: 'system',
  setMode: () => {},
  isDark: false,
  palette: lightPalette,
});

export function ThemeProvider({ children }: PropsWithChildren) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored === 'light' || stored === 'dark' || stored === 'system') {
        setModeState(stored);
      }
    });
  }, []);

  const setMode = (next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  };

  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const palette = isDark ? darkPalette : lightPalette;

  const value = useMemo(() => ({ mode, setMode, isDark, palette }), [mode, isDark, palette]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/**
 * Themed StyleSheet factory: `const styles = useThemedStyles(createStyles)`
 * where `createStyles = (palette: Palette) => StyleSheet.create({...})`
 * sits at module level. Styles rebuild only when the scheme flips.
 */
export function useThemedStyles<T>(factory: (palette: Palette) => T): T {
  const { palette } = useTheme();
  return useMemo(() => factory(palette), [factory, palette]);
}
