"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/app", label: "Activity" },
  { href: "/app/ideas", label: "Ideas" },
  { href: "/app/apps", label: "Apps" },
] as const;

/** The app's three parts: what loompa saw, what it suggests building, and what it has built. */
export function AppTabs() {
  const path = usePathname();
  return (
    <div className="flex items-center gap-0.5 rounded-full border bg-background/70 p-0.5 text-sm">
      {TABS.map((t) => {
        const active = t.href === "/app" ? path === "/app" : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full px-3 py-1 font-medium transition-colors",
              active ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
