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

// One built app on its own page. The app takes the stage: it shows its own name and purpose, so the
// page adds only the way back.
export default function AppPage({ params }: PageProps<"/app/apps/[id]">) {
  return (
    <main className="mx-auto grid w-full max-w-xl flex-1 content-start gap-4 px-4 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6">
      <Link
        href="/app/apps"
        className="justify-self-start text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        ← All apps
      </Link>
      <Suspense fallback={<Skeleton className="h-[40rem] rounded-2xl" />}>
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
  return (
    <>
      <h1 className="sr-only">{b.name}</h1>
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <AppFrame id={b.id} title={b.name} height={b.manifest?.embed?.height} />
      </div>
    </>
  );
}
