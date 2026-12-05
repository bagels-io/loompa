import { Download } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";

// The public landing page. Everything else (the app, at /app) sits behind the login gate.
export default function Landing() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-10 px-5 py-6 pt-[max(1.5rem,env(safe-area-inset-top))] sm:py-10">
      <header className="flex items-center justify-between gap-3">
        <span className="font-semibold tracking-tight">{site.name}</span>
        <ThemeToggle />
      </header>

      <section className="flex flex-col items-center gap-5 text-center">
        <Image src="/icon.png" alt="" width={144} height={144} priority unoptimized className="drop-shadow-xl" />
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Software you didn&apos;t know you needed.
        </h1>
        <p className="text-lg text-muted-foreground italic">Your work is the prompt.</p>
        <a href={site.macDownload} className={buttonVariants({ size: "lg" })}>
          <Download aria-hidden />
          Download for Mac
        </a>
        <p className="text-sm text-muted-foreground">
          macOS 15 or later. Hackathon prototype: the first time, right-click the app and choose <strong>Open</strong>.{" "}
          <a href={site.macReleases} className="underline underline-offset-4">
            All releases
          </a>
        </p>
      </section>

      <section className="grid gap-4 text-base leading-relaxed">
        <h2 className="text-xl font-semibold tracking-tight">What is it?</h2>
        <p>
          Lots of people use ChatGPT, but very few think to build their own software. It isn&apos;t that they
          can&apos;t: they just don&apos;t notice the chances.
        </p>
        <p>
          <strong>{site.name} notices for you.</strong> It&apos;s a Mac app that, with your permission, looks at your
          screen every few minutes and learns how you work. When it spots something you do over and over, it suggests a
          small app that would do it for you, shows what it saw and roughly how much time you&apos;d save. Say yes, and
          it builds the app, checks it works and adds it to your own library.
        </p>
        <p>
          <strong>For example:</strong> a city hall permit clerk checks every application against the same checklist and
          types the same correction letter each time. {site.name} offers a permit checker that runs the checks and
          drafts the letter. (Our demo uses made-up data.)
        </p>
        <p className="text-sm text-muted-foreground">
          Screenshots only after you allow them, and you can pause any time. This is a hackathon prototype, not a
          finished security product.
        </p>
      </section>

      <footer className="mt-auto flex flex-wrap justify-between gap-3 border-t pt-4 text-sm text-muted-foreground">
        <a href={site.repo} className="underline underline-offset-4">
          Source on GitHub
        </a>
        <Link href="/app" className="underline underline-offset-4">
          Team? Open the app
        </Link>
      </footer>
    </main>
  );
}
