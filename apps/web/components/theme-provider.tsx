'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';

/**
 * The design has one set of colors, made for light. To bring dark mode back,
 * give globals.css a `.dark` set, set this to undefined, and put ThemeToggle
 * back in the top bar (components/workspace/shell.tsx).
 */
const FORCED_THEME: string | undefined = 'light';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      forcedTheme={FORCED_THEME}
    >
      {children}
    </NextThemesProvider>
  );
}
