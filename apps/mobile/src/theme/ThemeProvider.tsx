import { createContext, type PropsWithChildren, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { darkColors, lightColors, radii, shadows, spacing, typography, type ColorTokens } from './tokens';

export type AppTheme = {
  colors: ColorTokens;
  isDark: boolean;
  radii: typeof radii;
  shadows: typeof shadows;
  spacing: typeof spacing;
  typography: typeof typography;
};

const ThemeContext = createContext<AppTheme | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const isDark = useColorScheme() === 'dark';
  const theme = useMemo<AppTheme>(() => ({
    colors: isDark ? darkColors : lightColors,
    isDark,
    radii,
    shadows,
    spacing,
    typography,
  }), [isDark]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}
