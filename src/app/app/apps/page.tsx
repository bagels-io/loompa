import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppLibrary } from "@/components/app-library";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { listBuilds } from "@/server/builds";
import { ownerEmail } from "@/server/user";

// Apps: the library of apps the factory has built for you. Each tile opens its app.
export default function Apps() {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-6 px-4 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="grid gap-1">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Apps</h1>
        <p className="text-muted-foreground">The apps loompa has built for you. Open one to use it.</p>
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
        <AppLibrary
          apps={apps.map((b) => ({
            id: b.id,
            name: b.name,
            blurb: b.blurb,
            checks: b.manifest?.checks ?? null,
            hasArt: b.has_art,
            hasEvidence: b.has_evidence,
            height: b.manifest?.embed?.height,
          }))}
        />
      )}
    </>
  );
}
