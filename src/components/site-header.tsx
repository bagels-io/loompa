import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "@/lib/site";

/** The menu bar on every page: icon and name on the left, page links on the right. */
export function SiteHeader({ children, href = "/" }: { children?: ReactNode; href?: string }) {
  return (
    <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-[#ebe4d8] bg-[#f8f5ef]/90 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-md sm:px-6">
      <Link href={href} className="flex items-center gap-2 font-semibold tracking-tight">
        <Image src="/icon.png" alt="" width={28} height={28} unoptimized />
        {site.name}
        {process.env.APP_VERSION && (
          <span className="font-mono text-xs font-normal text-muted-foreground" title="Web app version (commit count)">
            v{process.env.APP_VERSION}
          </span>
        )}
      </Link>
      <nav className="flex items-center gap-1 text-sm">{children}</nav>
    </header>
  );
}

/** The warm glow behind every page, from the icon's orange and gold. */
export function Glow() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_45%,rgb(249_115_22/0.14),transparent_70%),radial-gradient(40%_35%_at_60%_60%,rgb(234_179_8/0.10),transparent_70%)]"
    />
  );
}

/** The GitHub mark (lucide has no brand icons). */
export function GitHubIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden {...props}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
