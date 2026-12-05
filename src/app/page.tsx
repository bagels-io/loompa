import { Download } from "lucide-react";
import Image from "next/image";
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

      <main className="flex flex-1 items-center justify-center px-5 pt-6 pb-[max(4rem,env(safe-area-inset-bottom))]">
        <div className="grid max-w-5xl items-center justify-items-center gap-8 text-center md:grid-cols-[auto_1fr] md:justify-items-start md:gap-14 md:text-left">
          <Image
            src="/icon.png"
            alt={`${site.name} app icon: a document with a table and a chart, half-wrapped in gold foil`}
            width={512}
            height={512}
            priority
            className="size-36 drop-shadow-xl sm:size-44 md:size-64"
          />
          <div className="grid justify-items-center gap-6 md:justify-items-start">
            <h1 className="max-w-3xl text-5xl font-semibold tracking-tight text-balance sm:text-7xl">
              Your work is the prompt.
            </h1>
            <p className="max-w-xl text-lg text-balance text-muted-foreground sm:text-xl">
              {site.name} watches how you work and builds the little apps that make it easier.
            </p>
            <p className="max-w-xl text-base font-medium text-balance sm:text-lg">
              If you can do it twice, {site.name} can build it once.
            </p>
            <a href={site.macDownload} className={buttonVariants({ size: "lg" })}>
              <Download aria-hidden />
              Download for Mac
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
