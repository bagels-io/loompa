"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, FileUp, Hammer, Loader2, Pencil, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { Idea } from "@/server/discovery";
import type { SpecQuestion, SpecState } from "@/server/spec";

type Answer = string | string[];
const MAX_FILE = 200_000;

/**
 * Finalize, in a popup: the model's questions (pre-filled from the screenshots), then a summary of
 * the spec it wrote, then Build. Answers are saved when the popup closes, so it can be picked up later.
 */
export function FinalizeDialog({
  idea,
  open,
  onOpenChange,
  onChanged,
}: {
  idea: Idea;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The idea's state changed (started, ready, built): the card updates its button. */
  onChanged: (spec: SpecState) => void;
}) {
  const [spec, setSpec] = useState<SpecState | null>(null);
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const onChangedRef = useRef(onChanged);
  useEffect(() => {
    onChangedRef.current = onChanged;
  });
  const working = spec?.status === "drafting" || spec?.status === "writing";

  const take = (s: SpecState) => {
    setSpec(s);
    // Fill in the questions not seen yet: the saved answer, or what the screenshots suggest.
    setAnswers((prev) => {
      const next = { ...prev };
      for (const q of s.questions) if (!(q.id in next)) next[q.id] = q.answer ?? q.suggested;
      return next;
    });
    onChangedRef.current(s);
  };

  async function call(body: object) {
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/ideas/${idea.id}/spec`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "That didn't work. Try again.");
      else take(data as SpecState);
      return res.ok;
    } catch {
      setError("Couldn't reach loompa. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  // Opening: load where it is, and start if it hasn't.
  useEffect(() => {
    if (!open) return;
    let stop = false;
    (async () => {
      try {
        const res = await fetch(`/api/ideas/${idea.id}/spec`, { cache: "no-store" });
        const data = await res.json();
        if (stop) return;
        if (!res.ok) return setError(data.error ?? "That didn't work.");
        if ((data as SpecState).status === "" && (data as SpecState).idea_status === "new")
          await call({ action: "start" });
        else take(data as SpecState);
      } catch {
        if (!stop) setError("Couldn't reach loompa. Try again.");
      }
    })();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, [open, idea.id]);

  // While the model works, check every few seconds.
  useEffect(() => {
    if (!open || !working) return;
    let stop = false;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/ideas/${idea.id}/spec`, { cache: "no-store" });
        if (!stop && res.ok) take((await res.json()) as SpecState);
      } catch {
        // The next check tries again.
      }
    }, 2500);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [open, working, idea.id]);

  const payload = () =>
    (spec?.questions ?? []).map((q) => ({ id: q.id, answer: answers[q.id] ?? (q.kind === "checklist" ? [] : "") }));

  function close(next: boolean) {
    if (!next && spec?.status === "asking") {
      // Keep what was typed; the popup can be opened again later.
      void fetch(`/api/ideas/${idea.id}/spec`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "save", answers: payload() }),
      }).catch(() => {});
    }
    onOpenChange(next);
  }

  async function build() {
    if (await call({ action: "build" })) window.dispatchEvent(new Event("loompa:builds-changed"));
  }

  const status = spec?.status;
  const built = spec?.idea_status === "approved";
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Finalize {idea.name}</DialogTitle>
          <DialogDescription>
            {built
              ? "The spec is with the factory."
              : status === "ready"
                ? "Here's what the factory will build. Check it, then Build."
                : status === "asking"
                  ? "Just what the app can't work without. Answers are filled in from what loompa saw where it could: check them, then write the spec."
                  : "Before the factory builds it, loompa writes a spec: what the app does, its rules and how to check it."}
          </DialogDescription>
        </DialogHeader>

        <DialogBody aria-live="polite" aria-busy={working || !spec}>
          {!spec && !error && <Waiting text="Opening…" />}
          {status === "drafting" && (
            <Waiting text="Reading the screenshots and writing questions about what they don't show. This takes a minute." />
          )}
          {status === "writing" && (
            <Waiting text="Reading your answers and the pages and documents you pointed to, then writing the spec. This takes a minute or two." />
          )}
          {status === "failed" && !built && (
            <p className="flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
              <span>That didn&apos;t work: {spec?.error || "something went wrong"}. Try again.</span>
            </p>
          )}
          {status === "asking" && !built && spec && (
            <Questions
              questions={spec.questions}
              round={spec.round}
              answers={answers}
              onAnswer={(id, a) => setAnswers((prev) => ({ ...prev, [id]: a }))}
            />
          )}
          {(status === "ready" || built) && spec && <Summary spec={spec} />}
          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          )}
        </DialogBody>

        <DialogFooter>
          {built ? (
            <Button
              onClick={() => {
                onOpenChange(false);
                document.getElementById("factory")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              <Check aria-hidden />
              See it in the Factory
            </Button>
          ) : status === "asking" ? (
            <>
              <Button variant="outline" onClick={() => close(false)} disabled={busy}>
                Finish later
              </Button>
              <Button onClick={() => call({ action: "submit", answers: payload() })} disabled={busy}>
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
                Write the spec
              </Button>
            </>
          ) : status === "ready" ? (
            <>
              <Button variant="outline" onClick={() => call({ action: "edit" })} disabled={busy}>
                <Pencil aria-hidden />
                Change answers
              </Button>
              <Button onClick={build} disabled={busy}>
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Hammer aria-hidden />}
                Build
              </Button>
            </>
          ) : status === "failed" ? (
            <Button onClick={() => call({ action: "retry" })} disabled={busy}>
              <RotateCcw aria-hidden />
              Try again
            </Button>
          ) : (
            <Button variant="outline" onClick={() => close(false)}>
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Waiting({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-2 py-6 text-sm text-muted-foreground">
      <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin" aria-hidden />
      {text}
    </p>
  );
}

function Questions({
  questions,
  round,
  answers,
  onAnswer,
}: {
  questions: SpecQuestion[];
  round: number;
  answers: Record<number, Answer>;
  onAnswer: (id: number, a: Answer) => void;
}) {
  const current = questions.filter((q) => q.round === round);
  const earlier = questions.filter((q) => q.round !== round);
  const list = (qs: SpecQuestion[]) => (
    <ol className="grid gap-6">
      {qs.map((q, i) => (
        <QuestionField key={q.id} n={i + 1} q={q} value={answers[q.id]} onChange={(a) => onAnswer(q.id, a)} />
      ))}
    </ol>
  );
  return (
    <div className="grid gap-6">
      {list(current)}
      {earlier.length > 0 && (
        <details className="rounded-xl border p-3">
          <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">
            Your first answers ({earlier.length})
          </summary>
          <div className="pt-3">{list(earlier)}</div>
        </details>
      )}
    </div>
  );
}

function QuestionField({
  n,
  q,
  value,
  onChange,
}: {
  n: number;
  q: SpecQuestion;
  value: Answer | undefined;
  onChange: (a: Answer) => void;
}) {
  const id = `q-${q.id}`;
  const text = typeof value === "string" ? value : "";
  const ticked = Array.isArray(value) ? value : [];
  const [fileError, setFileError] = useState("");

  const head = (
    <div className="grid gap-0.5">
      <label
        htmlFor={q.kind === "choice" || q.kind === "checklist" ? undefined : id}
        id={`${id}-label`}
        className="font-medium"
      >
        <span className="text-muted-foreground">{n}. </span>
        {q.prompt}
      </label>
      {q.why && <p className="text-sm text-muted-foreground">{q.why}</p>}
    </div>
  );

  if (q.kind === "choice")
    return (
      <li className="grid gap-2">
        {head}
        <div role="radiogroup" aria-labelledby={`${id}-label`} className="grid gap-1">
          {q.options.map((o) => (
            <label
              key={o}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm has-checked:border-primary has-checked:bg-primary/5"
            >
              <input
                type="radio"
                name={id}
                value={o}
                checked={text === o}
                onChange={() => onChange(o)}
                className="size-4 accent-[var(--primary)]"
              />
              {o}
            </label>
          ))}
        </div>
      </li>
    );

  if (q.kind === "checklist")
    return (
      <li className="grid gap-2">
        {head}
        <div role="group" aria-labelledby={`${id}-label`} className="grid gap-1">
          {q.options.map((o) => (
            <label key={o} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm">
              <Checkbox
                checked={ticked.includes(o)}
                onCheckedChange={(v) => onChange(v ? [...ticked, o] : ticked.filter((x) => x !== o))}
              />
              {o}
            </label>
          ))}
        </div>
      </li>
    );

  return (
    <li className="grid gap-2">
      {head}
      <Textarea
        id={id}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        rows={q.kind === "document" ? 6 : q.kind === "url" ? 2 : 3}
        placeholder={
          q.kind === "url"
            ? "https://…"
            : q.kind === "document"
              ? "Paste the text, or a link to it (https://…)"
              : "Your answer"
        }
        className={q.kind === "url" ? "font-mono text-sm" : "text-sm"}
      />
      {q.kind === "document" && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm focus-within:ring-3 focus-within:ring-ring/50 hover:bg-muted">
            <FileUp className="size-4" aria-hidden />
            Upload a text or HTML file
            <input
              type="file"
              accept=".txt,.text,.md,.csv,.html,.htm,text/plain,text/html"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (f.size > MAX_FILE) return setFileError("That file is too big (200 KB at most).");
                setFileError("");
                onChange(await f.text());
              }}
            />
          </label>
          {fileError && <span className="text-sm text-destructive">{fileError}</span>}
        </div>
      )}
    </li>
  );
}

function Summary({ spec }: { spec: SpecState }) {
  const s = spec.summary;
  const section = (title: string, items: string[]) =>
    items.length > 0 && (
      <section className="grid gap-1">
        <h3 className="text-sm font-semibold">{title}</h3>
        <ul className="list-disc pl-5 text-sm">
          {items.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      </section>
    );
  return (
    <div className="grid gap-4">
      {s && (
        <>
          <p>{s.what}</p>
          {spec.data_sources.length > 0 && (
            <section className="grid gap-1">
              <h3 className="text-sm font-semibold">Where it reads the data</h3>
              <ul className="list-disc pl-5 text-sm">
                {spec.data_sources.map((d) => (
                  <li key={d.address} className="min-w-0 break-words">
                    {d.holds ? `${d.holds}: ` : ""}
                    <span className="font-mono text-xs">{d.address}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {section("What you give it", s.inputs)}
          {section("What it gives back", s.outputs)}
          {section("Rules it follows", s.rules)}
          {section("Text it writes word for word", s.wording)}
          {section("How the factory will check it", s.checks)}
          {s.open_points.length > 0 && (
            <section className="grid gap-1 rounded-xl bg-muted/60 p-3">
              <h3 className="text-sm font-semibold">Still assumed</h3>
              <ul className="list-disc pl-5 text-sm text-muted-foreground">
                {s.open_points.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {spec.sources.length > 0 && (
        <section className="grid gap-1">
          <h3 className="text-sm font-semibold">What it read</h3>
          <ul className="grid gap-1 text-sm">
            {spec.sources.map((src, i) => (
              <li key={i} className="min-w-0 break-words">
                {src.error ? (
                  <span className="text-muted-foreground">
                    <span className="font-mono text-xs">{src.name}</span>: couldn&apos;t be read ({src.error}), so
                    loompa used your screenshots of it
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    {src.kind === "url" ? <span className="font-mono text-xs">{src.name}</span> : `Pasted: ${src.name}`}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <details className="rounded-xl border p-3">
        <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">The full spec</summary>
        <pre className="mt-2 text-xs leading-relaxed break-words whitespace-pre-wrap">{spec.prd}</pre>
      </details>
    </div>
  );
}
