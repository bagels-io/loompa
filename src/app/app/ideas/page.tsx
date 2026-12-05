import { Repeat } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { repetitiveWork } from "@/server/captures";
import { env } from "@/server/env";
import { currentUser } from "@/server/user";

// Ideas: apps loompa suggests from what it has seen, and the factory that builds the ones you approve.
export default function Ideas() {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-10 px-4 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6">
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
        <Empty className="border bg-card/60 backdrop-blur">
          <EmptyHeader>
            <EmptyTitle>No ideas yet</EmptyTitle>
            <EmptyDescription>
              When loompa has seen the same kind of work a few times, it suggests an app here: what it would do, the
              screenshots that led to it, and roughly how much time it could save.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="grid content-start gap-3" aria-labelledby="signals">
          <h2 id="signals" className="text-lg font-semibold tracking-tight">
            Repetitive work seen so far
          </h2>
          <Suspense fallback={<Skeleton className="h-32 rounded-2xl" />}>
            <Signals />
          </Suspense>
        </section>

        <section className="grid content-start gap-3" aria-labelledby="factory">
          <h2 id="factory" className="text-lg font-semibold tracking-tight">
            Factory
          </h2>
          <div className="grid gap-3 rounded-2xl border bg-card/70 p-4 shadow-xs backdrop-blur">
            <p className="text-sm text-muted-foreground">Nothing is being built. An approved idea goes through:</p>
            <ol className="grid gap-2 text-sm">
              {[
                ["Check existing apps", "Use one you already have, if it fits"],
                ["Write the spec", "What it does, and how we'll know it works"],
                ["Assess risks", "Data it touches, what could go wrong"],
                ["Build", "A small, self-contained app"],
                ["Test", "Run it against the spec's checks"],
                ["Publish", "Add it to Apps, or say plainly why it failed"],
              ].map(([step, what], i) => (
                <li key={step} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs">
                    {i + 1}
                  </span>
                  <span>
                    <span className="font-medium">{step}</span>
                    <span className="text-muted-foreground"> · {what}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </main>
  );
}

const time = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";

async function Signals() {
  await connection();
  const email = (await currentUser())?.email ?? (env().GATE !== "sso" ? "local" : null);
  const { total, recent } = email ? repetitiveWork(email) : { total: 0, recent: [] };
  if (!total)
    return (
      <p className="rounded-2xl border bg-card/70 p-4 text-sm text-muted-foreground backdrop-blur">
        None yet. Screenshots the AI marks as repetitive on the Activity tab show up here.
      </p>
    );
  return (
    <div className="grid gap-2 rounded-2xl border bg-card/70 p-4 shadow-xs backdrop-blur">
      <p className="text-sm text-muted-foreground">
        {total} screenshot{total === 1 ? "" : "s"} looked like repetitive work. The latest:
      </p>
      <ul className="grid gap-2" aria-label="Repetitive work">
        {recent.map((r) => (
          <li key={r.id} className="flex items-start gap-2 text-sm">
            <Repeat className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
            <span className="min-w-0">
              <span className="font-medium">{r.title}</span>
              <span className="text-muted-foreground">
                {" "}
                · {r.app} · <span className="font-mono text-xs">{time(r.captured_at)}</span>
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
