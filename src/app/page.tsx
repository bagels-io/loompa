import { Download, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { GitHubIcon, Glow, SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";

// The public landing page: the pitch, then the 90-second video (or a placeholder until it's ready). Everything else (the app, at /app) sits behind the login gate.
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

      <main className="flex flex-1 flex-col items-center justify-center gap-16 px-5 pt-6 pb-[max(4rem,env(safe-area-inset-bottom))]">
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
              See how the work really gets done.
            </h1>
            <p className="max-w-xl text-lg text-balance text-muted-foreground sm:text-xl">
              {site.name} shows an organisation how its people really spend their time, finds the work they repeat, and
              builds the small apps that take it off their plate.
            </p>
            <p className="max-w-xl text-base font-medium text-balance sm:text-lg">
              User research that runs itself: evidence instead of anecdotes, and a spec ready to build.
            </p>
            <a href={site.macDownload} className={buttonVariants({ size: "lg" })}>
              <Download aria-hidden />
              Download for Mac
            </a>
          </div>
        </div>
        <PitchVideo />
      </main>
    </div>
  );
}

/** The pitch video, or a placeholder in the same 16:9 frame until site.pitchVideo is set. */
function PitchVideo() {
  return (
    <section aria-label="The 90-second pitch" className="w-full max-w-4xl">
      <div className="aspect-video w-full overflow-hidden rounded-3xl bg-plum shadow-2xl ring-4 ring-gold/80">
        {site.pitchVideo ? (
          <video src={site.pitchVideo} controls playsInline preload="metadata" className="size-full" />
        ) : (
          <div className="grid size-full place-items-center bg-[radial-gradient(60%_60%_at_50%_45%,rgb(101_44_144/0.55),transparent_75%)] p-6 text-center">
            <div className="grid justify-items-center gap-4">
              <span className="grid size-16 place-items-center rounded-full bg-gold text-plum sm:size-20">
                <Play aria-hidden className="size-7 translate-x-0.5 fill-current sm:size-9" />
              </span>
              <p className="font-heading text-2xl text-[#faf7ef] sm:text-3xl">The 90-second pitch</p>
              <p className="text-sm text-lavender/80 sm:text-base">Coming soon.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
