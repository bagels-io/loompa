import { Download, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { GitHubIcon, Glow, SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";

// The public landing page: the pitch, how it works in three steps with real screenshots, then the 90-second video (or a placeholder until it's ready). Everything else (the app, at /app) sits behind the login gate.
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
          {/* The icon unwraps once, then stays open; with reduced motion it's the still icon. */}
          <picture>
            <source srcSet="/icon.png" media="(prefers-reduced-motion: reduce)" />
            <img
              src="/landing/unwrap.webp"
              alt={`${site.name} app icon: a document with a table and a chart, unwrapping from gold foil`}
              width={512}
              height={512}
              fetchPriority="high"
              className="size-36 drop-shadow-xl sm:size-44 md:size-64"
            />
          </picture>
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
        <HowItWorks />
        <PitchVideo />
      </main>
    </div>
  );
}

const STEPS = [
  {
    title: "It watches the work",
    text: "With consent, a small Mac app takes a screenshot every few minutes. AI reads each one: the system, the task, the details. Sensitive screens are left out.",
    image: "/landing/activity.webp",
    alt: "loompa's Activity tab with real screenshots from the Mac app, each described by AI: reviewing a permit application, checking the zoning rules, viewing a parcel record.",
  },
  {
    title: "It spots the opportunities",
    text: "It groups the screenshots into patterns of repeated work, with how often and how long, and proposes the app each one points to, graded for impact, effort and confidence.",
    image: "/landing/ideas.webp",
    alt: "loompa's Ideas tab: a permit checker idea graded five chocolate bars for impact, one Oompa-Loompa for effort and five eyes for confidence.",
  },
  {
    title: "It builds the apps",
    text: "Approve an idea and confirm a few pre-filled answers. The factory writes the spec from the team's own rules, builds the app, tests it and adds it to the library.",
    image: "/landing/app.webp",
    alt: "A permit intake app loompa built: the address and parcel match, all attachments are there, the height does not comply and the lot coverage complies.",
  },
] as const;

/** From start to finish in three steps, each with a real screenshot. */
function HowItWorks() {
  return (
    <section aria-labelledby="how" className="grid w-full max-w-6xl gap-8">
      <h2 id="how" className="text-center font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        From the work people do to the apps that help them
      </h2>
      <ol className="grid gap-8 md:grid-cols-3 md:gap-6">
        {STEPS.map((s, i) => (
          <li key={s.title} className="grid content-start gap-4">
            <div className="overflow-hidden rounded-2xl border bg-card shadow-lg">
              <Image src={s.image} alt={s.alt} width={960} height={720} className="aspect-[4/3] w-full object-cover" />
            </div>
            <div className="grid gap-1.5">
              <h3 className="flex items-center gap-3 text-lg font-semibold">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm text-primary-foreground">
                  {i + 1}
                </span>
                {s.title}
              </h3>
              <p className="text-muted-foreground">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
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
