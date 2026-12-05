import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "@/lib/site";

/** The menu bar on every page: icon and name on the left, page links on the right. */
export function SiteHeader({ children, href = "/" }: { children?: ReactNode; href?: string }) {
  return (
    <header className="flex items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-6">
      <Link href={href} className="flex items-center gap-2 font-semibold tracking-tight">
        <Image src="/icon.png" alt="" width={28} height={28} unoptimized />
        {site.name}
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
