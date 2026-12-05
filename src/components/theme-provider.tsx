"use client";

import { ThemeProvider as NextThemes } from "next-themes";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    // Light only, for now: one look everywhere.
    <NextThemes attribute="class" forcedTheme="light" enableSystem={false} disableTransitionOnChange storageKey="theme">
      {children}
    </NextThemes>
  );
}
