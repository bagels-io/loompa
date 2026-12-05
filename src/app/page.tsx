import { Download } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";

// The public landing page: one screen. Everything else (the app, at /app) sits behind the login gate.
export default function Landing() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      {/* Warm glow, from the icon's orange and gold. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_45%,rgb(249_115_22/0.16),transparent_70%),radial-gradient(40%_35%_at_60%_60%,rgb(234_179_8/0.12),transparent_70%)]"
      />

      <header className="flex items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <Image src="/icon.png" alt="" width={28} height={28} unoptimized />
          {site.name}
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <a href={site.repo} className={buttonVariants({ variant: "ghost", size: "sm" })}>
            GitHub
          </a>
          <Link href="/app" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Open app
          </Link>
          <ThemeToggle />
        </nav>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-5 pb-[max(4rem,env(safe-area-inset-bottom))] text-center">
        <h1 className="max-w-3xl text-5xl font-semibold tracking-tight text-balance sm:text-7xl">
          Software you didn&apos;t know you needed.
        </h1>
        <p className="max-w-xl text-lg text-balance text-muted-foreground sm:text-xl">
          {site.name} watches how you work and builds the little apps that make it easier.{" "}
          <em>Your work is the prompt.</em>
        </p>
        <div className="flex flex-col items-center gap-3">
          <a href={site.macDownload} className={buttonVariants({ size: "lg" })}>
            <Download aria-hidden />
            Download for Mac
          </a>
          <p className="text-xs text-muted-foreground">
            macOS 15+ · first launch: right-click → Open ·{" "}
            <a href={site.macReleases} className="underline underline-offset-4">
              releases
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
