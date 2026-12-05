"use client";

import { MoonIcon, SunIcon, SunMoonIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const NEXT: Record<string, string> = { system: "light", light: "dark", dark: "system" };
const LABEL: Record<string, string> = { system: "Theme: auto", light: "Theme: light", dark: "Theme: dark" };

/** Cycles Auto → Light → Dark. */
export function ThemeToggle() {
  const { theme = "system", setTheme } = useTheme();
  // The server doesn't know the visitor's choice: render "auto" until mounted.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const t = mounted ? theme : "system";
  const Icon = t === "light" ? SunIcon : t === "dark" ? MoonIcon : SunMoonIcon;
  return (
    <Button variant="ghost" size="icon" aria-label={LABEL[t]} title={LABEL[t]} onClick={() => setTheme(NEXT[t])}>
      <Icon />
    </Button>
  );
}
