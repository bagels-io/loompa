import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppFrame } from "@/components/app-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { getBuild } from "@/server/builds";
import { ownerEmail } from "@/server/user";

// The address names the app, so the menu bar's active tab (it reads the address) is only known per
// request: let this page wait for the request instead of prerendering a shell.
export const instant = false;

// One built app on its own page, with what the factory checked before it was published.
export default function AppPage({ params }: PageProps<"/app/apps/[id]">) {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-6 px-4 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6">
      <Link href="/app/apps" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        ← All apps
      </Link>
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <App params={params} />
      </Suspense>
    </main>
  );
}

async function App({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const id = Number((await params).id);
  const email = await ownerEmail();
  const b = email && Number.isInteger(id) ? getBuild(id, email) : undefined;
  if (!b || b.status !== "done") notFound();
  const m = b.manifest;
  const facts: [string, string][] = [];
  if (m?.checks) facts.push(["Checks", `${m.checks.passed} of ${m.checks.total} pass`]);
  if (m?.acceptance?.total) {
    facts.push(["From your own work", `${m.acceptance.passed} of ${m.acceptance.total} cases give the same result`]);
  }
  if (m?.review) {
    facts.push(["Code review", `${m.review.blocking ?? 0} blocking, ${m.review.advice ?? 0} advice`]);
  }
  if (m?.version) facts.push(["Version", String(m.version)]);
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <AppFrame id={b.id} title={b.name} height={m?.embed?.height} />
      </div>
      <div className="grid content-start gap-4">
        <div className="grid gap-1">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{b.name}</h1>
          {b.blurb && <p className="text-muted-foreground">{b.blurb}</p>}
        </div>
        <section
          className="grid gap-3 rounded-2xl border bg-card/70 p-4 shadow-xs backdrop-blur"
          aria-labelledby="checked"
        >
          <h2 id="checked" className="text-sm font-medium">
            How it was checked
          </h2>
          <dl className="grid gap-2 text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right font-mono text-xs">{v}</dd>
              </div>
            ))}
          </dl>
          {b.has_evidence && (
            <a
              href={`/api/apps/${b.id}/evidence`}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium underline underline-offset-4"
            >
              See every check and its screenshot
            </a>
          )}
        </section>
      </div>
    </div>
  );
}
