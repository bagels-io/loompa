import { connection } from "next/server";
import { Suspense } from "react";
import { ConnectMac, DisconnectMac } from "@/components/connect-mac";
import { NoteForm } from "@/components/note-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { site } from "@/lib/site";
import { listDevices } from "@/server/devices";
import { env } from "@/server/env";
import { listNotes } from "@/server/notes";
import { currentUser } from "@/server/user";

// Starter page: a working example of every layer (SQLite + migration, Zod-checked
// API route, shadcn/ui, light and dark, phone-first). Replace it with the real app.
export default function Home() {
  return (
    <main className="mx-auto grid max-w-2xl gap-6 px-4 py-6 pt-[max(1.5rem,env(safe-area-inset-top))] sm:py-10">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{site.name}</h1>
          <p className="text-sm text-muted-foreground">{site.description}</p>
        </div>
        <ThemeToggle />
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Your Macs</CardTitle>
          <CardDescription>
            The Loompa Mac app takes a screenshot every few minutes while you work and sends it here.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Suspense fallback={<Skeleton className="h-16" />}>
            <Devices />
          </Suspense>
          <ConnectMac />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Notes</CardTitle>
          <CardDescription>
            An example feature, kept in SQLite. Delete it (and <code>migrations/0001_init.sql</code>&apos;s table) when
            you build the real thing.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <NoteForm />
          <Suspense fallback={<Skeleton className="h-16" />}>
            <Notes />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

const when = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";

async function Devices() {
  await connection();
  const email = (await currentUser())?.email ?? (env().GATE === "none" ? "local" : null);
  const devices = email ? listDevices(email) : [];
  if (!devices.length) return <p className="text-sm text-muted-foreground">No Mac connected yet.</p>;
  return (
    <ul className="grid gap-2" aria-label="Macs">
      {devices.map((d) => (
        <li key={d.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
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

async function Notes() {
  await connection();
  const [notes, user] = [listNotes(), await currentUser()];
  if (!notes.length)
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>No notes yet</EmptyTitle>
          <EmptyDescription>{user ? `Signed in as ${user.email}. ` : ""}Add the first one above.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  return (
    <ul className="grid gap-2" aria-label="Notes">
      {notes.map((n) => (
        <li key={n.id} className="rounded-lg border px-3 py-2 text-sm">
          <p className="break-words whitespace-pre-wrap">{n.body}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {n.author ? `${n.author} · ` : ""}
            {new Date(n.created_at).toISOString().slice(0, 16).replace("T", " ")} UTC
          </p>
        </li>
      ))}
    </ul>
  );
}
