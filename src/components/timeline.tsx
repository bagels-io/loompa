"use client";

import { Repeat, ShieldAlert, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import type { TimelineItem } from "@/server/captures";

// The server doesn't know the viewer's time zone or clock: render UTC dates until mounted, then
// local times with "Today" and "Yesterday". The clock is read to the minute, so it stays stable.
const noSubscribe = () => () => {};
const useNowMinute = () =>
  useSyncExternalStore(
    noSubscribe,
    () => Math.floor(Date.now() / 60_000) * 60_000,
    () => 0,
  );

function formatters(local: boolean) {
  const timeZone = local ? undefined : "UTC";
  return {
    time: new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", timeZone }),
    day: new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", timeZone }),
    key: new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone }),
  };
}

/** Screenshots newest first, grouped by day, with what the AI saw in each. Refreshes itself. */
export function Timeline({ items, aiEnabled }: { items: TimelineItem[]; aiEnabled: boolean }) {
  const router = useRouter();
  const now = useNowMinute();
  const f = formatters(now !== 0);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [confirm, setConfirm] = useState<number[] | null>(null);
  const [deleting, startDelete] = useTransition();
  // Ids that are no longer on the page (deleted elsewhere) drop out of the selection.
  const selected = new Set([...picked].filter((id) => items.some((i) => i.id === id)));

  const toggle = (id: number, on: boolean) =>
    setPicked((p) => {
      const next = new Set(p);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const stopSelecting = () => {
    setSelecting(false);
    setPicked(new Set());
  };
  const remove = (ids: number[]) =>
    startDelete(async () => {
      const res =
        ids.length === 1
          ? await fetch(`/api/captures/${ids[0]}`, { method: "DELETE" })
          : await fetch("/api/captures/delete", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ ids }),
            });
      setConfirm(null);
      if (!res.ok) {
        toast.error("Couldn't delete. Try again.");
        return;
      }
      toast.success(ids.length === 1 ? "Screenshot deleted" : `${ids.length} screenshots deleted`);
      stopSelecting();
      router.refresh();
    });

  // New screenshots and descriptions arrive in the background: pick them up while the tab is open.
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 15_000);
    return () => clearInterval(t);
  }, [router]);

  if (!items.length)
    return (
      <Empty className="border bg-card/60 backdrop-blur">
        <EmptyHeader>
          <EmptyTitle>No screenshots yet</EmptyTitle>
          <EmptyDescription>
            Connect a computer and keep working. Screenshots appear here every few minutes, each with a note on what you
            were doing.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );

  const today = now ? f.key.format(now) : "";
  const yesterday = now ? f.key.format(now - 86_400_000) : "";
  const days: { key: string; label: string; items: TimelineItem[] }[] = [];
  for (const item of items) {
    const key = f.key.format(item.captured_at);
    let day = days.at(-1);
    if (day?.key !== key) {
      const label = key === today ? "Today" : key === yesterday ? "Yesterday" : f.day.format(item.captured_at);
      days.push((day = { key, label, items: [] }));
    }
    day.items.push(item);
  }

  return (
    <TooltipProvider delay={150}>
      <div className="grid gap-6">
        <div className="flex min-h-8 flex-wrap items-center gap-2">
          {selecting ? (
            <>
              <Button size="sm" variant="ghost" onClick={stopSelecting}>
                <X aria-hidden />
                Cancel
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPicked(selected.size === items.length ? new Set() : new Set(items.map((i) => i.id)))}
              >
                {selected.size === items.length ? "Select none" : "Select all"}
              </Button>
              <span className="text-sm text-muted-foreground" aria-live="polite">
                {selected.size} selected
              </span>
              <Button
                size="sm"
                variant="destructive"
                className="ml-auto"
                disabled={!selected.size || deleting}
                onClick={() => setConfirm([...selected])}
              >
                <Trash2 aria-hidden />
                Delete{selected.size ? ` ${selected.size}` : ""}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="outline" className="ml-auto" onClick={() => setSelecting(true)}>
              Select
            </Button>
          )}
        </div>

        {days.map((d) => (
          <section key={d.key} aria-label={d.label} className="grid gap-3">
            <h2 className="sticky top-[calc(2.875rem+max(0.75rem,env(safe-area-inset-top)))] z-10 -mx-1 bg-background/70 px-1 py-1 text-sm font-medium text-muted-foreground backdrop-blur">
              {d.label}
            </h2>
            <ol className="grid gap-3" aria-label={`Screenshots, ${d.label}`}>
              {d.items.map((item) => (
                <Entry
                  key={item.id}
                  item={item}
                  time={f.time.format(item.captured_at)}
                  aiEnabled={aiEnabled}
                  selecting={selecting}
                  selected={selected.has(item.id)}
                  onSelect={(on) => toggle(item.id, on)}
                  onDelete={() => setConfirm([item.id])}
                />
              ))}
            </ol>
          </section>
        ))}

        <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && !deleting && setConfirm(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {confirm?.length === 1 ? "Delete this screenshot?" : `Delete ${confirm?.length} screenshots?`}
              </AlertDialogTitle>
              <AlertDialogDescription>
                The {confirm?.length === 1 ? "image" : "images"} and what the AI said about{" "}
                {confirm?.length === 1 ? "it" : "them"} are deleted for good.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Keep</AlertDialogCancel>
              <Button variant="destructive" disabled={deleting} onClick={() => confirm && remove(confirm)}>
                {deleting ? "Deleting…" : "Delete"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </TooltipProvider>
  );
}

/** A badge that explains itself on hover or keyboard focus. */
function Flag({
  label,
  reason,
  className,
  icon,
}: {
  label: string;
  reason: string;
  className?: string;
  icon: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Badge tabIndex={0} className={cn("cursor-help", className)} aria-label={`${label}: ${reason}`} />}
      >
        {icon}
        {label}
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
}

const OLD_REASON = "Flagged before loompa recorded reasons.";

type EntryProps = {
  item: TimelineItem;
  time: string;
  aiEnabled: boolean;
  selecting: boolean;
  selected: boolean;
  onSelect: (on: boolean) => void;
  onDelete: () => void;
};

function Entry({ item, time, aiEnabled, selecting, selected, onSelect, onDelete }: EntryProps) {
  const src = `/api/captures/${item.id}/image`;
  return (
    <li
      className={cn(
        "relative grid gap-3 rounded-2xl border bg-card/70 p-3 shadow-xs backdrop-blur sm:grid-cols-[minmax(0,15rem)_1fr] sm:gap-4",
        selecting && "sm:grid-cols-[auto_minmax(0,15rem)_1fr]",
        selected && "ring-2 ring-foreground/70",
      )}
    >
      {selecting && (
        <label className="flex items-center gap-2 self-start text-sm sm:pt-1">
          <Checkbox
            checked={selected}
            onCheckedChange={(on) => onSelect(on === true)}
            aria-label={`Select the screenshot from ${time}`}
          />
          <span className="sm:sr-only">Select</span>
        </label>
      )}
      <a
        href={src}
        target="_blank"
        rel="noopener"
        className="group relative block overflow-hidden rounded-lg border bg-muted"
        aria-label={`Open the screenshot from ${time}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- served from our own gated route */}
        <img
          src={src}
          alt=""
          loading="lazy"
          className={cn(
            "aspect-[16/10] w-full object-cover object-top transition group-hover:scale-[1.02]",
            item.sensitive && "blur-md group-hover:blur-none",
          )}
        />
        {item.sensitive && (
          <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-background/80 px-2 py-1 text-xs">
            <ShieldAlert className="size-3.5" aria-hidden /> Sensitive: hover or open to see
          </span>
        )}
      </a>

      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <time className="font-mono text-foreground tabular-nums" dateTime={new Date(item.captured_at).toISOString()}>
            {time}
          </time>
          {item.app_name && <span>{item.app_name}</span>}
          {item.category && item.category !== "other" && <Badge variant="secondary">{item.category}</Badge>}
          {item.repetitive && (
            <Flag
              label="Repetitive"
              reason={item.repetitive_reason || OLD_REASON}
              icon={<Repeat aria-hidden />}
              className="bg-lavender text-primary"
            />
          )}
          {item.sensitive && (
            <Flag
              label="Sensitive"
              reason={item.sensitive_reason || OLD_REASON}
              icon={<ShieldAlert aria-hidden />}
              className="bg-rose-500/10 text-rose-700"
            />
          )}
          {!selecting && (
            <Button
              size="icon-sm"
              variant="ghost"
              className="-my-1 ml-auto text-muted-foreground hover:text-destructive"
              onClick={onDelete}
              aria-label={`Delete the screenshot from ${time}`}
            >
              <Trash2 aria-hidden />
            </Button>
          )}
        </div>

        {item.status === "done" ? (
          <>
            <p className="font-medium text-balance">{item.title}</p>
            <p className="text-sm text-muted-foreground">{item.activity}</p>
            {item.details.length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="Seen on screen">
                {item.details.slice(0, 6).map((d, i) => (
                  <li key={i} className="rounded-md border bg-background/60 px-2 py-0.5 text-xs break-words">
                    {d}
                  </li>
                ))}
                {item.details.length > 6 && (
                  <li className="px-1 py-0.5 text-xs text-muted-foreground">+{item.details.length - 6} more</li>
                )}
              </ul>
            )}
          </>
        ) : (
          <>
            <p className="line-clamp-2 font-medium break-words">{item.window_title || item.app_name || "Screenshot"}</p>
            <p className="text-sm text-muted-foreground">
              {item.status === "pending" && aiEnabled && (
                <span className="animate-pulse">Working out what&apos;s on screen…</span>
              )}
              {item.status === "pending" && !aiEnabled && "AI descriptions are off."}
              {item.status === "error" && "Couldn't describe this one."}
              {item.status === "skipped" && "This image type can't be described."}
            </p>
          </>
        )}
      </div>
    </li>
  );
}
