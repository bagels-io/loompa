import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { GitHubIcon, Glow, SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: `Team · ${site.name}` };

// The people who made loompa, in costume. Public, like the landing page.
type Member = { name: string; github: string; photo: string | null };

const TEAM: Member[] = [
  { name: "Keith Mander", github: "kmander", photo: "/team/keith-mander.webp" },
  { name: "Ryan Kaminsky", github: "ryankaminsky", photo: "/team/ryan-kaminsky.webp" },
  { name: "Vishal Keshari", github: "kesharibhai84", photo: "/team/vishal-keshari.webp" },
  { name: "Harshit Srivastava", github: "HrxSrv", photo: "/team/harshit-srivastava.webp" },
];

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("");

export default function Team() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <Glow />
      <SiteHeader>
        <a href={site.repo} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <GitHubIcon className="size-4" />
          GitHub
        </a>
        <Link href="/app" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Open app
        </Link>
      </SiteHeader>

      <main className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-10 px-5 pt-8 pb-[max(3rem,env(safe-area-inset-bottom))]">
        <div className="grid gap-2 text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">The music makers</h1>
          <p className="text-lg text-balance text-muted-foreground">
            The team behind {site.name}, dressed for the factory. Powered by pure imagination.
          </p>
        </div>

        <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4" aria-label="Team">
          {TEAM.map((m) => (
            <li key={m.name} className="grid gap-3 rounded-2xl border bg-card/80 p-3 shadow-xs backdrop-blur">
              {m.photo ? (
                <Image
                  src={m.photo}
                  alt={`${m.name} in a purple top hat and velvet jacket`}
                  width={600}
                  height={600}
                  sizes="(min-width: 1024px) 240px, 45vw"
                  className="aspect-square w-full rounded-xl object-cover"
                />
              ) : (
                <div
                  className="grid aspect-square w-full place-items-center rounded-xl bg-muted text-4xl font-semibold text-muted-foreground"
                  role="img"
                  aria-label={`${m.name}: photo coming soon`}
                >
                  {initials(m.name)}
                </div>
              )}
              <div className="grid gap-0.5 px-1 pb-1">
                <p className="font-medium">{m.name}</p>
                <a
                  href={`https://github.com/${m.github}`}
                  className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                >
                  <GitHubIcon className="size-3.5" />
                  {m.github}
                </a>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
