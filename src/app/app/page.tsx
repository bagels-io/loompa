import { after, connection } from "next/server";
import { Suspense } from "react";
import { ConnectMac, DisconnectMac } from "@/components/connect-mac";
import { Glow, SiteHeader } from "@/components/site-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { Timeline } from "@/components/timeline";
import { Skeleton } from "@/components/ui/skeleton";
import { analysisEnabled, kickAnalysis, model } from "@/server/analysis";
import { timeline } from "@/server/captures";
import { listDevices } from "@/server/devices";
import { env } from "@/server/env";
import { currentUser } from "@/server/user";

// The app: what loompa has seen on your Macs (screenshots, with what the AI saw in each),
// and the Macs that send them.
export default function AppHome() {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <Glow />
      <SiteHeader href="/app">
        <ThemeToggle />
      </SiteHeader>

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-4 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="grid min-w-0 content-start gap-6" aria-labelledby="activity">
          <div className="grid gap-1">
            <h1 id="activity" className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Activity
            </h1>
            <p className="text-muted-foreground">What loompa has seen on your Mac, newest first.</p>
          </div>
          <Suspense fallback={<TimelineSkeleton />}>
            <Activity />
          </Suspense>
        </section>

        <aside className="order-first grid content-start gap-4 lg:sticky lg:top-4 lg:order-last lg:self-start">
          <Panel title="Your Macs">
            <Suspense fallback={<Skeleton className="h-14" />}>
              <Devices />
            </Suspense>
            <ConnectMac />
          </Panel>
          <Panel title="AI">
            <Suspense fallback={<Skeleton className="h-10" />}>
              <AiStatus />
            </Suspense>
          </Panel>
        </aside>
      </main>
    </div>
  );
}

async function owner() {
  return (await currentUser())?.email ?? (env().GATE !== "sso" ? "local" : null);
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3 rounded-2xl border bg-card/70 p-4 shadow-xs backdrop-blur" aria-label={title}>
      <h2 className="text-sm font-medium">{title}</h2>
      {children}
    </section>
  );
}

async function Activity() {
  await connection();
  const email = await owner();
  // Pick up anything not described yet (after a restart, or a key added later).
  after(() => void kickAnalysis());
  return <Timeline items={email ? timeline(email) : []} aiEnabled={analysisEnabled()} />;
}

function TimelineSkeleton() {
  return (
    <div className="grid gap-3">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-40 rounded-2xl" />
      ))}
    </div>
  );
}

const when = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";

async function Devices() {
  await connection();
  const email = await owner();
  const devices = email ? listDevices(email) : [];
  if (!devices.length) return <p className="text-sm text-muted-foreground">No Mac connected yet.</p>;
  return (
    <ul className="grid gap-2" aria-label="Macs">
      {devices.map((d) => (
        <li
          key={d.id}
          className="flex items-center justify-between gap-3 rounded-lg border bg-background/60 px-3 py-2 text-sm"
        >
          <div className="min-w-0">
            <p className="font-medium">{d.name || "Mac"}</p>
            <p className="text-xs text-muted-foreground">
              {d.captures} screenshot{d.captures === 1 ? "" : "s"}
              {d.last_capture ? ` · last ${when(d.last_capture)}` : ""}
            </p>
          </div>
          <DisconnectMac id={d.id} />
        </li>
      ))}
    </ul>
  );
}

async function AiStatus() {
  await connection();
  if (!analysisEnabled())
    return (
      <p className="text-sm text-muted-foreground">
        Off. Screenshots are kept but not described. Set <code className="font-mono text-xs">ANTHROPIC_API_KEY</code> to
        turn it on.
      </p>
    );
  return (
    <p className="text-sm text-muted-foreground">
      On. Each screenshot is sent to Claude (<span className="font-mono text-xs">{model()}</span>) to describe what
      you&apos;re working on.
    </p>
  );
}
