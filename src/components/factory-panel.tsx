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

const active = (b: Build) => b.status === "queued" || b.status === "building";

/** The factory, live: the build in progress with its real stages, or the latest one that finished. */
export function FactoryPanel({ initial }: { initial: Build[] }) {
  const [builds, setBuilds] = useState(initial);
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
    };
    // Often while something is being built, now and then otherwise (an idea may have just been approved).
    const timer = setInterval(load, busy ? 2500 : 10_000);
    // The Ideas panel says when an idea was just approved, so the new build shows at once.
    window.addEventListener("loompa:builds-changed", load);
    return () => {
      stop = true;
      clearInterval(timer);
      window.removeEventListener("loompa:builds-changed", load);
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
  const waiting = builds.filter((b) => b.status === "queued" && b.id !== build.id).length;
  return (
    <div className="grid gap-3 rounded-2xl border bg-card/70 p-4 shadow-xs backdrop-blur" aria-live="polite">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-medium">{build.name}</p>
        <p className="text-sm text-muted-foreground">
          {build.status === "queued" && "Waiting for the factory"}
          {build.status === "building" && "Building now"}
          {build.status === "done" && "Built and in Apps"}
          {build.status === "failed" && "Not published"}
        </p>
      </div>
      <StageList stages={stages} />
      {build.checks && build.status !== "failed" && (
        <p className="font-mono text-xs text-muted-foreground">
          {build.checks.passed} of {build.checks.total} checks passing
          {build.checks.failed ? ` · ${build.checks.failed} failing` : ""}
        </p>
      )}
      {build.status === "building" && build.agents.length > 0 && (
        <p className="text-xs text-muted-foreground">Working now: {build.agents.slice(0, 4).join(", ")}</p>
      )}
      {build.status === "failed" && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{build.reason}</p>
      )}
      {(build.status === "done" || build.has_evidence) && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {build.status === "done" && (
            <Link href={`/app/apps/${build.id}`} className="font-medium underline underline-offset-4">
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
      {waiting > 0 && (
        <p className="text-xs text-muted-foreground">
          {waiting} more {waiting === 1 ? "idea is" : "ideas are"} waiting.
        </p>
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
              s.state === "done" && "border-foreground bg-foreground text-background",
              s.state === "running" && "animate-pulse border-info bg-info text-background",
              (s.state === "failed" || s.state === "stopped") && "border-destructive text-destructive",
              (s.state === "waiting" || s.state === "skipped") && "text-muted-foreground",
            )}
          >
            {s.state === "done" ? (
              <Check className="size-3.5" aria-hidden />
            ) : s.state === "failed" ? (
              <X className="size-3.5" aria-hidden />
            ) : (
              i + 1
            )}
          </span>
          <span className={cn((s.state === "waiting" || s.state === "skipped") && "text-muted-foreground")}>
            <span className="font-medium">{s.name}</span>
            {s.detail && <span className="text-muted-foreground"> · {s.detail}</span>}
            <span className="sr-only"> ({s.state})</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
