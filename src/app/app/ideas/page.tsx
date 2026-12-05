import { Repeat } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { FactoryPanel } from "@/components/factory-panel";
import { IdeasPanel } from "@/components/ideas-panel";
import { listBuilds } from "@/server/builds";
import { discoveryState, newSignals } from "@/server/discovery";
import { kindName } from "@/server/playbook";
import { ownerEmail } from "@/server/user";

// Ideas: apps loompa suggests from what it has seen, and the factory that builds the ones you approve.
export default function Ideas() {
  return (
    <main className="mx-auto grid w-full max-w-7xl flex-1 content-start gap-8 px-4 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="grid min-w-0 content-start gap-10">
        <div className="grid gap-1">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Ideas</h1>
          <p className="text-muted-foreground">
            Apps loompa thinks would help, from what it has seen you do. Approve one and the factory builds it.
          </p>
        </div>

        <section className="grid gap-3" aria-labelledby="suggested">
          <h2 id="suggested" className="text-lg font-semibold tracking-tight">
            Suggested apps
          </h2>
          <Suspense fallback={<Skeleton className="h-28 rounded-2xl" />}>
            <Suggested />
          </Suspense>
        </section>

        <section className="grid content-start gap-3" aria-labelledby="signals">
          <h2 id="signals" className="text-lg font-semibold tracking-tight">
            Repetitive work
          </h2>
          <Suspense fallback={<Skeleton className="h-32 rounded-2xl" />}>
            <Signals />
          </Suspense>
        </section>
      </div>

      {/* The factory stays beside the ideas while you read them: what is being built, live. */}
      <aside
        className="grid content-start gap-3 lg:sticky lg:top-17 lg:max-h-[calc(100dvh-5.5rem)] lg:self-start lg:overflow-y-auto lg:pr-1"
        aria-labelledby="factory"
      >
        <h2 id="factory" className="text-lg font-semibold tracking-tight">
          Factory
        </h2>
        <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
          <Factory />
        </Suspense>
      </aside>
    </main>
  );
}

const time = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";

async function Suggested() {
  await connection();
  const email = await ownerEmail();
  if (!email) return null;
  return <IdeasPanel initial={discoveryState(email)} />;
}

async function Factory() {
  await connection();
  const email = await ownerEmail();
  return <FactoryPanel initial={email ? listBuilds(email) : []} />;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// What loompa has understood (the patterns from the latest look) and what has come in since, grouped
// by app. The Ideas panel refreshes this page when a look finishes.
async function Signals() {
  await connection();
  const email = await ownerEmail();
  if (!email) return null;
  const { patterns, run } = discoveryState(email);
  const fresh = newSignals(email);
  const lastDone = run?.status === "done" ? run : null;
  if (!patterns.length && !fresh.total)
    return (
      <p className="rounded-2xl border bg-card/70 p-4 text-sm text-muted-foreground backdrop-blur">
        None yet. Screenshots the AI marks as repetitive on the Activity tab show up here.
      </p>
    );
  return (
    <div className="grid gap-4 rounded-2xl border bg-card/70 p-4 shadow-xs backdrop-blur">
      {patterns.length > 0 && (
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">
            From the last look{lastDone?.finished_at ? ` (${time(lastDone.finished_at)})` : ""}:
          </p>
          <ul className="grid gap-3" aria-label="Patterns">
            {patterns.map((p) => (
              <li key={p.id} className="flex items-start gap-2 text-sm">
                <Repeat className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span className="grid min-w-0 gap-0.5">
                  <span>
                    <span className="font-medium">{p.name}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      · {p.times_seen === 1 ? "seen once" : `seen ${p.times_seen} times`}
                      {p.apps.length ? ` · ${p.apps.join(", ")}` : ""}
                    </span>
                  </span>
                  <span className="text-muted-foreground">{p.summary}</span>
                  {p.kinds.length > 0 && (
                    <span className="text-xs text-muted-foreground">{p.kinds.map(kindName).join(" → ")}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {fresh.total > 0 && (
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">
            {fresh.since === null
              ? `${plural(fresh.total, "screenshot")} from the last 7 days looked like repetitive work:`
              : `Since then, ${plural(fresh.total, "more screenshot")} looked like repetitive work:`}
          </p>
          <ul className="grid gap-2" aria-label="Repetitive screenshots by app">
            {fresh.groups.map((g) => (
              <li key={`${g.app}|${g.category}`} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{g.app || "Unknown app"}</span>
                  <span className="text-muted-foreground"> · {g.category}</span>
                </span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{g.count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
