"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Check, Clock, FileCheck, Loader2, RotateCcw, Sparkles, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { kindName } from "@/server/playbook";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { GRADES, Grade, type GradeKind } from "@/components/grade-icons";
import { confidenceGrade, effortGrade, impactGrade, isQuickWin, rank } from "@/lib/grades";
import { FinalizeDialog } from "@/components/finalize-dialog";
import type { DiscoveryState, Idea } from "@/server/discovery";
import type { SpecState } from "@/server/spec";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
};

/** "Look for ideas": the button, the latest run, the ideas to decide on and the patterns behind them. */
export function IdeasPanel({ initial }: { initial: DiscoveryState }) {
  const [state, setState] = useState(initial);
  const [withImages, setWithImages] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<number | "run" | "reset" | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const running = state.run?.status === "running";
  const router = useRouter();
  const wasRunning = useRef(running);

  // When a look finishes, refresh the page so "Repetitive work" shows its patterns.
  useEffect(() => {
    if (wasRunning.current && !running) router.refresh();
    wasRunning.current = running;
  }, [running, router]);

  useEffect(() => {
    if (!running) return;
    let stop = false;
    const timer = setInterval(async () => {
      try {
        const res = await fetch("/api/discovery", { cache: "no-store" });
        if (!stop && res.ok) setState((await res.json()) as DiscoveryState);
      } catch {
        // The next poll tries again.
      }
    }, 2500);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [running]);

  async function look() {
    setError("");
    setPending("run");
    try {
      const res = await fetch("/api/discovery", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ with_images: withImages }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "That didn't work. Try again.");
      else setState(data as DiscoveryState);
    } catch {
      setError("Couldn't reach loompa. Try again.");
    } finally {
      setPending(null);
    }
  }

  async function decide(idea: Idea, action: "dismiss" | "restore") {
    setError("");
    setPending(idea.id);
    try {
      const res = await fetch(`/api/ideas/${idea.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as { idea?: Idea; error?: string };
      if (!res.ok || !data.idea) {
        setError(data.error ?? "That didn't work. Try again.");
        return;
      }
      const updated = data.idea;
      setState((s) => {
        const ideas = s.ideas.filter((i) => i.id !== updated.id);
        const dismissed = s.dismissed.filter((i) => i.id !== updated.id);
        if (updated.status === "dismissed") return { ...s, ideas, dismissed: [updated, ...dismissed] };
        const at = s.ideas.findIndex((i) => i.id === updated.id);
        return {
          ...s,
          ideas: at >= 0 ? s.ideas.map((i) => (i.id === updated.id ? updated : i)) : [updated, ...ideas],
          dismissed,
        };
      });
      if (action === "dismiss")
        toast(`Dismissed ${updated.name}`, {
          action: { label: "Undo", onClick: () => void decide(updated, "restore") },
        });
    } catch {
      setError("Couldn't reach loompa. Try again.");
    } finally {
      setPending(null);
    }
  }

  async function reset() {
    setError("");
    setPending("reset");
    try {
      const res = await fetch("/api/discovery", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "That didn't work. Try again.");
      else {
        setState(data as DiscoveryState);
        router.refresh();
        toast("Ideas cleared");
      }
    } catch {
      setError("Couldn't reach loompa. Try again.");
    } finally {
      setPending(null);
      setConfirmReset(false);
    }
  }

  const run = state.run;
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 rounded-2xl border bg-card/70 p-4 shadow-xs backdrop-blur">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Button
            onClick={look}
            disabled={!state.enabled || running || pending === "run"}
            size="lg"
            className="bg-gold text-plum hover:bg-gold/85"
          >
            {running || pending === "run" ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {running ? "Looking…" : "Look for ideas"}
          </Button>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              checked={withImages}
              onCheckedChange={(v) => setWithImages(v === true)}
              disabled={!state.enabled || running}
            />
            Also send screenshots (up to 10)
          </label>
          {(run || state.dismissed.length > 0) && (
            <Button
              variant="ghost"
              className="ml-auto min-h-11 text-muted-foreground"
              onClick={() => setConfirmReset(true)}
              disabled={running || pending === "reset"}
            >
              <RotateCcw aria-hidden />
              Reset
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {!state.enabled
            ? "Set OPENAI_API_KEY to look for ideas."
            : running
              ? `Reading your last week of screenshots${run?.with_images ? ", with some of the images" : ""}. This takes a minute or two.`
              : run?.status === "failed"
                ? `The last try didn't work: ${run.error}`
                : run?.status === "done"
                  ? run.screenshots
                    ? `Looked at ${plural(run.screenshots, "screenshot")} in ${plural(run.sessions, "session")}${
                        run.images ? ` (${plural(run.images, "image")} sent)` : ""
                      } ${ago(run.finished_at ?? run.started_at)}: ${plural(run.patterns, "pattern")}, ${plural(run.ideas, "idea")}.`
                    : run.error
                  : "Reads the descriptions of your screenshots from the last 7 days and looks for work you repeat. Running it again replaces the ideas you haven't decided on."}
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      {state.ideas.length > 0 ? (
        <>
          <GradeKey />
          <ul className="grid gap-4 lg:grid-cols-2" aria-label="Ideas">
            {rank(state.ideas).map((idea) => (
              <IdeaCard
                key={idea.id}
                idea={idea}
                busy={pending === idea.id}
                onDecide={(a) => decide(idea, a)}
                onSpec={(spec) =>
                  setState((s) => ({
                    ...s,
                    ideas: s.ideas.map((i) =>
                      i.id === spec.idea_id
                        ? { ...i, spec_status: spec.status, status: spec.idea_status, build_id: spec.build_id }
                        : i,
                    ),
                  }))
                }
              />
            ))}
          </ul>
        </>
      ) : (
        run?.status === "done" &&
        run.screenshots > 0 && (
          <p className="rounded-2xl border bg-card/70 p-4 text-sm text-muted-foreground backdrop-blur">
            {run.ideas
              ? "Nothing left to decide from the last look. Dismissed ideas are below; look again for new ones."
              : "No ideas this time. Nothing repeated clearly enough to be worth an app."}
          </p>
        )
      )}

      {state.dismissed.length > 0 && (
        <details className="rounded-2xl border bg-card/70 p-4 text-sm shadow-xs backdrop-blur">
          <summary className="min-h-11 cursor-pointer content-center font-medium">
            Dismissed ({state.dismissed.length})
          </summary>
          <p className="text-muted-foreground">Runs don&apos;t suggest these again. Restore one to bring it back.</p>
          <ul className="mt-2 grid gap-1" aria-label="Dismissed ideas">
            {state.dismissed.map((idea) => (
              <li key={idea.id} className="flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="font-medium">{idea.name}</span>
                  <span className="text-muted-foreground"> · {idea.blurb}</span>
                </span>
                <Button
                  variant="outline"
                  className="min-h-11 shrink-0"
                  onClick={() => decide(idea, "restore")}
                  disabled={pending === idea.id}
                >
                  <Undo2 aria-hidden />
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <AlertDialog open={confirmReset} onOpenChange={(open) => !open && pending !== "reset" && setConfirmReset(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear all ideas?</AlertDialogTitle>
            <AlertDialogDescription>
              Every idea (approved and dismissed ones too), the patterns found and the record of past looks are deleted,
              so the next look starts fresh. Apps the factory has built, and builds in progress, stay.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending === "reset"}>Keep</AlertDialogCancel>
            <Button variant="destructive" disabled={pending === "reset"} onClick={reset}>
              {pending === "reset" ? "Clearing…" : "Clear ideas"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function IdeaCard({
  idea,
  busy,
  onDecide,
  onSpec,
}: {
  idea: Idea;
  busy: boolean;
  onDecide: (action: "dismiss") => void;
  onSpec: (spec: SpecState) => void;
}) {
  const [finalizing, setFinalizing] = useState(false);
  const p = idea.pattern;
  const each = p && p.times_seen ? Math.round((p.minutes_observed / p.times_seen) * 10) / 10 : 0;
  const impact = impactGrade(idea.hours_per_month);
  const effort = effortGrade(idea.complexity);
  const confidence = confidenceGrade(idea.confidence, p?.times_seen);
  return (
    <li className="grid content-start gap-3 rounded-2xl border bg-card/80 p-4 shadow-xs backdrop-blur">
      <div className="grid gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="text-base font-semibold">{idea.name}</h3>
          {isQuickWin(impact.score, effort.score) && <Badge className="bg-gold text-plum">Quick win</Badge>}
        </div>
        <p className="text-sm">{idea.blurb}</p>
        {idea.kinds.length > 0 && (
          <ul className="flex flex-wrap gap-1.5 pt-1" aria-label="Kinds of work">
            {idea.kinds.map((k) => (
              <li key={k}>
                <Badge variant="secondary">{kindName(k)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-2 rounded-xl border bg-background/50 p-3">
        <Grade kind="impact" score={impact.score} why={impact.why} />
        <Grade kind="effort" score={effort.score} why={effort.why} />
        <Grade kind="confidence" score={confidence.score} why={confidence.why} />
      </div>

      {p && (
        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Seen {p.times_seen === 1 ? "once" : `${p.times_seen} times`}
            {each > 0 ? `, about ${each} min each` : ""} · {p.name}
          </span>
        </p>
      )}

      {idea.evidence.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Screenshots that led to this idea">
          {idea.evidence.map((id) => (
            <a
              key={id}
              href={`/api/captures/${id}/image`}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 overflow-hidden rounded-lg border focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a private, already-sized image route */}
              <img
                src={`/api/captures/${id}/image`}
                alt={`Screenshot ${id}`}
                loading="lazy"
                className="h-20 w-32 object-cover object-top"
              />
            </a>
          ))}
        </div>
      )}

      <div className="grid gap-1 text-sm">
        <p>
          <span className="font-medium">Problem: </span>
          {idea.problem}
        </p>
        <p>
          <span className="font-medium">The app: </span>
          {idea.solution}
        </p>
        {idea.removes.length > 0 && (
          <div>
            <p className="font-medium">Steps it removes:</p>
            <ul className="list-disc pl-5" aria-label="Steps it removes">
              {idea.removes.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="rounded-xl bg-muted/60 p-3 text-sm">
        <p className="font-medium">
          Could save about {idea.hours_per_month} h a month
          <span className="font-normal text-muted-foreground">
            {" "}
            ({idea.minutes_saved} min × {idea.times_per_week} a week)
          </span>
        </p>
        {idea.assumptions.length > 0 && (
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {idea.assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        )}
      </div>

      {(idea.limitations.length > 0 || idea.alternatives) && (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer content-center text-muted-foreground">
            Limits and alternatives
          </summary>
          {idea.limitations.length > 0 && (
            <ul className="list-disc pl-5">
              {idea.limitations.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          )}
          {idea.alternatives && <p className="mt-1 text-muted-foreground">{idea.alternatives}</p>}
        </details>
      )}

      {idea.status === "approved" ? (
        <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
          <Check className="size-4" aria-hidden /> The factory has it.
          <a href="#factory" className="underline underline-offset-4">
            See it in the Factory
          </a>
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setFinalizing(true)} disabled={busy}>
            {idea.spec_status === "ready" ? <FileCheck aria-hidden /> : <Check aria-hidden />}
            {idea.spec_status === ""
              ? "Finalize"
              : idea.spec_status === "ready"
                ? "Review the spec"
                : "Continue finalizing"}
          </Button>
          <Button variant="outline" onClick={() => onDecide("dismiss")} disabled={busy}>
            <X aria-hidden />
            Dismiss
          </Button>
          {(idea.spec_status === "drafting" || idea.spec_status === "writing") && (
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {idea.spec_status === "drafting" ? "Writing questions" : "Writing the spec"}
            </span>
          )}
        </div>
      )}
      <FinalizeDialog idea={idea} open={finalizing} onOpenChange={setFinalizing} onChanged={onSpec} />
    </li>
  );
}

/** What the grades on each card mean, with their icons. */
function GradeKey() {
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
      {(Object.keys(GRADES) as GradeKind[]).map((k) => (
        <div key={k} className="flex items-center gap-1.5">
          <dt className="flex items-center gap-1 font-medium text-foreground">
            {GRADES[k].icon({})}
            {GRADES[k].label}
          </dt>
          <dd>{GRADES[k].hint.toLowerCase()}</dd>
        </div>
      ))}
    </dl>
  );
}
