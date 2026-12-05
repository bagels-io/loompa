"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Build, Stage } from "@/server/builds";

// What every build goes through. Shown when nothing is being built, and as the names of the six
// stages the factory reports while it works.
const STAGES: [string, string][] = [
  ["Intake", "The approved idea's PRD becomes a work item"],
  ["Triage", "Agents look for gaps and turn the PRD into requirements"],
  ["Planning", "Checks are written before any code, then a plan"],
  ["Building", "One builder; testers who can't see the code run every check"],
  ["Review", "A second agent reads the code; a failing check holds the build"],
  ["Done", "The app appears in Apps, or this panel says plainly why not"],
];

// Every check is a chocolate on the conveyor: wrapped in gold foil when it passes, a bad egg when it
// fails, bobbing while a tester has it, an empty mould while it waits. Styles in globals.css.
const VERDICT: Record<string, { label: string; cell: string }> = {
  pass: { label: "passed", cell: "choc wrapped" },
  fail: { label: "failed", cell: "choc bad-egg" },
  invalid: { label: "could not be judged", cell: "choc bg-warning" },
  testing: { label: "being tested", cell: "choc testing" },
  retesting: { label: "being tested again", cell: "choc testing" },
  waiting: { label: "waiting", cell: "choc waiting" },
};
const TONE: Record<string, string> = {
  green: "bg-mint",
  red: "bg-destructive",
  amber: "bg-warning",
  blue: "bg-primary",
  gray: "bg-border",
};

const active = (b: Build) => b.status === "queued" || b.status === "building";

/** "45 s", "4 min", "1 h 12 min". */
function span(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
}

/** The factory, live: the build in progress with its stages, every check, and what each agent is doing. */
export function FactoryPanel({ initial }: { initial: Build[] }) {
  const [builds, setBuilds] = useState(initial);
  // The clock is only read after the page is in the browser, so the first render matches the server's.
  const [now, setNow] = useState(0);
  const busy = builds.some(active);

  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        const res = await fetch("/api/builds", { cache: "no-store" });
        const data = (await res.json()) as { builds?: Build[] };
        if (!stop && res.ok && data.builds) setBuilds(data.builds);
      } catch {
        // The next poll tries again.
      }
      if (!stop) setNow(Date.now());
    };
    // Often while something is being built, now and then otherwise (an idea may have just been approved).
    const timer = setInterval(load, busy ? 2500 : 10_000);
    const first = setTimeout(load, 0);
    return () => {
      stop = true;
      clearInterval(timer);
      clearTimeout(first);
    };
  }, [busy]);

  const build = builds.find(active) ?? builds[0];
  if (!build) {
    return (
      <div className="grid gap-3 rounded-2xl border bg-card/70 p-4 shadow-xs backdrop-blur">
        <p className="text-sm text-muted-foreground">Nothing is being built. An approved idea goes through:</p>
        <StageList stages={STAGES.map(([name, detail]) => ({ name, state: "idle", detail }))} />
      </div>
    );
  }

  const stages: Stage[] = build.stages.length
    ? build.stages
    : STAGES.map(([name]) => ({ name, state: "waiting", detail: "" }));
  const building = build.status === "building";
  const { cells, agents, activity, started_at } = build.live;
  const waiting = builds.filter((b) => b.status === "queued" && b.id !== build.id).length;
  const others = builds.filter((b) => b.id !== build.id && !active(b)).slice(0, 4);
  const running = now && started_at ? span((build.status === "building" ? now : build.updated_at) - started_at) : "";

  return (
    <div className="grid gap-4" aria-live="polite">
      <div className="grid gap-4 rounded-2xl border bg-card/80 p-4 shadow-xs backdrop-blur">
        <div className="grid gap-0.5">
          <p className="font-medium">{build.name}</p>
          <p className="text-sm text-muted-foreground">
            {build.status === "queued" && "Waiting for the factory"}
            {build.status === "building" && `Building now${running ? ` · ${running}` : ""}`}
            {build.status === "done" && `Built and in Apps${running ? ` · took ${running}` : ""}`}
            {build.status === "failed" && "Not published"}
          </p>
        </div>

        <StageList stages={stages} />

        {build.status === "failed" &&
          // Held at review waits on a person, so it's Candy Pink ("needs you"); anything else is an error.
          (build.reason.startsWith("held") ? (
            <p className="rounded-lg bg-candy/10 px-3 py-2 text-sm text-candy">{build.reason}</p>
          ) : (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{build.reason}</p>
          ))}

        {(cells.length > 0 || build.checks) && (
          <section className="grid gap-2 border-t pt-3" aria-label="Checks">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-medium">Checks</h3>
              {build.checks && (
                <p className="font-mono text-xs text-muted-foreground">
                  <span className="text-mint">{build.checks.passed}</span>/{build.checks.total} passing
                  {build.checks.failed ? ` · ${build.checks.failed} failing` : ""}
                </p>
              )}
            </div>
            {cells.length > 0 && (
              <>
                <ul
                  className={cn("belt flex flex-wrap gap-1 rounded-md px-1.5 pt-1.5 pb-2.5", building && "moving")}
                  aria-label="Every check, one chocolate each"
                >
                  {cells.map((c) => {
                    const v = VERDICT[c.verdict] ?? VERDICT.waiting;
                    return (
                      <li
                        key={c.id}
                        title={`${c.id} · ${c.title} · ${v.label}`}
                        className={cn("size-3 rounded-[3px]", v.cell)}
                      >
                        <span className="sr-only">
                          {c.id} {v.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <p className="text-xs text-muted-foreground">
                  Written before any code. Each is run in a browser by a tester that can&apos;t see the code: gold foil
                  when it passes, a bad egg when it fails.
                </p>
              </>
            )}
          </section>
        )}

        {building && agents.length > 0 && (
          <section className="grid gap-2 border-t pt-3" aria-label="Agents working now">
            <h3 className="text-sm font-medium">Working now</h3>
            <ul className="grid gap-2">
              {agents.map((a) => (
                <li key={a.who} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-2 text-sm">
                  <span className="size-2 animate-pulse self-center rounded-full bg-primary" aria-hidden />
                  <span className="truncate font-medium">{a.who}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {now && a.since ? span(now - a.since) : ""}
                  </span>
                  {a.doing && (
                    <span className="col-start-2 col-end-4 truncate font-mono text-xs text-muted-foreground">
                      {a.doing}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {activity.length > 0 && (
          <section className="grid gap-2 border-t pt-3" aria-label="Latest">
            <h3 className="text-sm font-medium">Latest</h3>
            <ul className="grid gap-1.5">
              {activity.slice(0, 6).map((e, i) => (
                <li
                  key={`${e.at}-${i}`}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-2 text-sm"
                >
                  <span className={cn("size-2 self-center rounded-full", TONE[e.tone] ?? TONE.gray)} aria-hidden />
                  <span className="truncate">{e.text}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {now && e.at ? `${span(now - e.at)} ago` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(build.status === "done" || build.has_evidence) && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-sm">
            {build.status === "done" && (
              <Link href={`/app/apps/${build.id}`} className="font-medium text-primary underline underline-offset-4">
                Open the app
              </Link>
            )}
            {build.has_evidence && (
              <a
                href={`/api/apps/${build.id}/evidence`}
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground underline underline-offset-4"
              >
                How it was checked
              </a>
            )}
          </p>
        )}
      </div>

      {(waiting > 0 || others.length > 0) && (
        <div className="grid gap-2 rounded-2xl border bg-card/70 p-4 text-sm shadow-xs backdrop-blur">
          {waiting > 0 && (
            <p className="text-muted-foreground">
              {waiting} more {waiting === 1 ? "idea is" : "ideas are"} waiting for the factory.
            </p>
          )}
          {others.length > 0 && (
            <ul className="grid gap-1.5" aria-label="Earlier builds">
              {others.map((b) => (
                <li key={b.id} className="flex items-baseline justify-between gap-3">
                  {b.status === "done" ? (
                    <Link href={`/app/apps/${b.id}`} className="truncate underline-offset-4 hover:underline">
                      {b.name}
                    </Link>
                  ) : (
                    <span className="truncate">{b.name}</span>
                  )}
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {b.status === "done"
                      ? b.manifest?.checks
                        ? `${b.manifest.checks.passed}/${b.manifest.checks.total} checks`
                        : "built"
                      : "not published"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function StageList({ stages }: { stages: Stage[] }) {
  return (
    <ol className="grid gap-2 text-sm">
      {stages.map((s, i) => (
        <li key={s.name} className="flex gap-3">
          <span
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs",
              s.state === "done" && "border-primary bg-primary text-primary-foreground",
              s.state === "running" && "border-gold bg-gold/30 text-plum",
              (s.state === "failed" || s.state === "stopped") && "border-destructive text-destructive",
              (s.state === "waiting" || s.state === "skipped") && "text-muted-foreground",
            )}
          >
            {s.state === "done" ? (
              <Check className="size-3.5" aria-hidden />
            ) : s.state === "running" ? (
              // eslint-disable-next-line @next/next/no-img-element -- a tiny fixed icon
              <img src="/grades/loompa.webp" alt="" width={16} height={16} className="loompa-walk size-4" />
            ) : s.state === "failed" ? (
              <X className="size-3.5" aria-hidden />
            ) : (
              i + 1
            )}
          </span>
          <span className={cn("min-w-0", (s.state === "waiting" || s.state === "skipped") && "text-muted-foreground")}>
            <span className="font-medium">{s.name}</span>
            {s.detail && <span className="text-muted-foreground"> · {s.detail}</span>}
            <span className="sr-only"> ({s.state})</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
