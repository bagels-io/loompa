import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppFrame } from "@/components/app-frame";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { listBuilds } from "@/server/builds";
import { ownerEmail } from "@/server/user";

// Apps: the apps the factory has built for you, each one live in its own frame.
export default function Apps() {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-6 px-4 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="grid gap-1">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Apps</h1>
        <p className="text-muted-foreground">The apps loompa has built for you. Use one here, or open it on its own.</p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <Library />
      </Suspense>
    </main>
  );
}

async function Library() {
  await connection();
  const email = await ownerEmail();
  const builds = email ? listBuilds(email) : [];
  const apps = builds.filter((b) => b.status === "done");
  const building = builds.filter((b) => b.status === "queued" || b.status === "building").length;
  return (
    <>
      {building > 0 && (
        <p className="text-sm text-muted-foreground">
          {building === 1 ? "One app is" : `${building} apps are`} being built.{" "}
          <Link href="/app/ideas" className="underline underline-offset-4">
            Watch the factory
          </Link>
        </p>
      )}
      {apps.length === 0 ? (
        <Empty className="border bg-card/60 backdrop-blur">
          <EmptyHeader>
            <EmptyTitle>No apps yet</EmptyTitle>
            <EmptyDescription>
              Approve an idea on the Ideas tab and, once the factory has built and tested it, it appears here.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3" aria-label="Your apps">
          {apps.map((b) => (
            <li key={b.id} className="grid overflow-hidden rounded-2xl border bg-card shadow-xs">
              <div className="grid gap-1 border-b p-4">
                <div className="flex items-center justify-between gap-3">
                  <Link href={`/app/apps/${b.id}`} className="font-medium underline-offset-4 hover:underline">
                    {b.name}
                  </Link>
                  {b.manifest?.checks && (
                    <Badge variant="secondary" className="font-mono">
                      {b.manifest.checks.passed}/{b.manifest.checks.total} checks
                    </Badge>
                  )}
                </div>
                {b.blurb && <p className="text-sm text-muted-foreground">{b.blurb}</p>}
              </div>
              <AppFrame id={b.id} title={b.name} height={b.manifest?.embed?.height} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
