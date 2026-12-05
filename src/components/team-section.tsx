import Image from "next/image";
import { GitHubIcon } from "@/components/site-header";
import { site } from "@/lib/site";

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

/** The team, in costume: the last section of the landing page (and where /team now goes). */
export function TeamSection() {
  return (
    <section id="team" aria-labelledby="team-title" className="grid w-full max-w-5xl scroll-mt-20 gap-8">
      <div className="grid gap-2 text-center">
        <h2 id="team-title" className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          The music makers
        </h2>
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
    </section>
  );
}
