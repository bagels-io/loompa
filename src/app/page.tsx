import { Download } from "lucide-react";
import Link from "next/link";
import { Glow, SiteHeader } from "@/components/site-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";

// The public landing page: one screen. Everything else (the app, at /app) sits behind the login gate.
export default function Landing() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <Glow />
      <SiteHeader>
        <a href={site.repo} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          GitHub
        </a>
        <Link href="/app" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Open app
        </Link>
        <ThemeToggle />
      </SiteHeader>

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
