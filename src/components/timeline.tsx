"use client";

import { Repeat, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { Badge } from "@/components/ui/badge";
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
    <div className="grid gap-8">
      {days.map((d) => (
        <section key={d.key} aria-label={d.label} className="grid gap-3">
          <h2 className="sticky top-[calc(2.875rem+max(0.75rem,env(safe-area-inset-top)))] z-10 -mx-1 bg-background/70 px-1 py-1 text-sm font-medium text-muted-foreground backdrop-blur">
            {d.label}
          </h2>
          <ol className="grid gap-3" aria-label={`Screenshots, ${d.label}`}>
            {d.items.map((item) => (
              <Entry key={item.id} item={item} time={f.time.format(item.captured_at)} aiEnabled={aiEnabled} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function Entry({ item, time, aiEnabled }: { item: TimelineItem; time: string; aiEnabled: boolean }) {
  const src = `/api/captures/${item.id}/image`;
  return (
    <li className="grid gap-3 rounded-2xl border bg-card/70 p-3 shadow-xs backdrop-blur sm:grid-cols-[minmax(0,15rem)_1fr] sm:gap-4">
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
            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300">
              <Repeat aria-hidden /> Repetitive
            </Badge>
          )}
        </div>

        {item.status === "done" ? (
          <>
            <p className="font-medium text-balance">{item.title}</p>
            <p className="text-sm text-muted-foreground">{item.activity}</p>
            {item.details.length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="Seen on screen">
                {item.details.map((d, i) => (
                  <li key={i} className="rounded-md border bg-background/60 px-2 py-0.5 text-xs">
                    {d}
                  </li>
                ))}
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
