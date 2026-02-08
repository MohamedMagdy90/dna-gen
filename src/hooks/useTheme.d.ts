import type { ReactNode } from 'react';

export type Theme = 'light' | 'dark';

export interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  mounted: boolean;
}

export function ThemeProvider(props: { children: ReactNode }): JSX.Element;
export function useTheme(): ThemeContextType;
