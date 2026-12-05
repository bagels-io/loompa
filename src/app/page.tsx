import { Download } from "lucide-react";
import Link from "next/link";
import { GitHubIcon, Glow, SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";

// The public landing page: one screen. Everything else (the app, at /app) sits behind the login gate.
export default function Landing() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <Glow />
      <SiteHeader>
        <Link href="/team" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Team
        </Link>
        <a href={site.repo} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <GitHubIcon className="size-4" />
          GitHub
        </a>
        <Link href="/app" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Open app
        </Link>
      </SiteHeader>

      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-5 pb-8 text-center">
        <p className="text-sm font-medium tracking-[0.2em] text-amber-700 uppercase">Pure imagination</p>
        <h1 className="max-w-3xl text-5xl font-semibold tracking-tight text-balance sm:text-7xl">
          Your work is the prompt.
        </h1>
        <p className="max-w-xl text-lg text-balance text-muted-foreground sm:text-xl">
          {site.name} watches how you work and builds the little apps that make it easier.
        </p>
        <p className="max-w-xl text-base font-medium text-balance sm:text-lg">
          If you can do it twice, {site.name} can build it once.
        </p>
        <div className="flex flex-col items-center gap-3">
          <a href={site.macDownload} className={buttonVariants({ size: "lg" })}>
            <Download aria-hidden />
            Download for Mac
          </a>
        </div>
      </main>

      {/* The line Wonka borrows, from Arthur O'Shaughnessy's "Ode" (1874, public domain). */}
      <figure className="px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center">
        <blockquote className="font-serif text-base text-balance text-foreground/80 italic sm:text-lg">
          &ldquo;We are the music makers, and we are the dreamers of dreams.&rdquo;
        </blockquote>
        <figcaption className="mt-1 text-xs text-muted-foreground">Arthur O&apos;Shaughnessy, Ode, 1874</figcaption>
      </figure>
    </div>
  );
}
