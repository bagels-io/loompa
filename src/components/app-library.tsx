"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AppWindow, Maximize2, Ticket, X } from "lucide-react";
import { AppFrame } from "@/components/app-frame";
import { buttonVariants } from "@/components/ui/button";
import { play } from "@/lib/sounds";

// The apps this browser has already unwrapped, so each new one arrives as a golden ticket just once.
const SEEN = "loompa:seen-apps";

function readSeen(): Set<number> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN) ?? "[]") as number[]);
  } catch {
    return new Set();
  }
}

export type LibraryApp = {
  id: number;
  name: string;
  blurb: string;
  /** Which models built and tested it, e.g. "Built by Claude Opus 5.5 · tested by OpenAI GPT-5.4". */
  madeBy: string;
  hasArt: boolean;
  height?: number;
};

/**
 * The app library: one tile per built app. A tile opens its app in a panel; from there it can go full screen.
 * It is for the people who use the apps, so it shows the apps only: how each was built and checked is in the
 * factory's view on the Ideas tab.
 */
export function AppLibrary({ apps }: { apps: LibraryApp[] }) {
  const [open, setOpen] = useState<LibraryApp | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  // Apps this browser hasn't seen yet: they arrive wrapped in gold foil, which peels away once. Read after
  // the page is in the browser (the server can't know), then remembered as soon as they've unwrapped.
  const [fresh, setFresh] = useState<number[]>([]);
  useEffect(() => {
    const seen = readSeen();
    const ids = apps.map((a) => a.id).filter((id) => !seen.has(id));
    if (!ids.length) return;
    const show = setTimeout(() => setFresh(ids), 0);
    const sound = setTimeout(() => play("rustle"), 500);
    const done = setTimeout(
      () => {
        play("chime");
        localStorage.setItem(SEEN, JSON.stringify([...seen, ...ids]));
      },
      1400 + ids.length * 250,
    );
    return () => [show, sound, done].forEach(clearTimeout);
  }, [apps]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Your apps">
        {apps.map((a) => (
          <li key={a.id} className="relative">
            {fresh.includes(a.id) && (
              <span className="pointer-events-none absolute -top-2 -right-2 z-20 flex items-center gap-1 overflow-hidden rounded-md bg-gold px-2 py-0.5 text-xs font-semibold text-plum shadow-md">
                <Ticket className="size-3.5" aria-hidden />
                New
                <span className="ticket-shine absolute inset-0" aria-hidden />
              </span>
            )}
            <button
              type="button"
              onClick={() => setOpen(a)}
              className="group grid w-full overflow-hidden rounded-2xl border bg-card text-left shadow-xs transition-shadow hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <span className="relative">
                <AppArt app={a} />
                {fresh.includes(a.id) && (
                  <span
                    className="foil-wrap peel absolute inset-0 z-10"
                    style={{ ["--peel-delay" as string]: `${0.5 + fresh.indexOf(a.id) * 0.25}s` }}
                    aria-hidden
                  />
                )}
              </span>
              <span className="grid gap-1 border-t p-4">
                <span className="font-medium">{a.name}</span>
                {a.blurb && <span className="line-clamp-2 text-sm text-muted-foreground">{a.blurb}</span>}
                {a.madeBy && <span className="pt-1 text-xs text-muted-foreground/80">{a.madeBy}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        aria-label={open?.name}
        onClose={() => setOpen(null)}
        // A click on the backdrop lands on the dialog itself; a click inside lands on a child.
        onClick={(e) => e.target === dialog.current && setOpen(null)}
        className="m-auto w-[min(30rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border bg-background p-0 text-foreground shadow-xl backdrop:bg-black/30 backdrop:backdrop-blur-sm"
      >
        {open && (
          <div className="flex max-h-[calc(100dvh-3rem)] flex-col">
            <div className="flex items-center justify-between gap-2 border-b bg-muted py-2 pr-2 pl-4">
              <p className="truncate font-medium">{open.name}</p>
              <div className="flex shrink-0 items-center gap-1">
                <Link
                  href={`/app/apps/${open.id}`}
                  className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                  aria-label="Open full screen"
                  title="Open full screen"
                >
                  <Maximize2 aria-hidden />
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(null)}
                  className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                  aria-label="Close"
                  title="Close"
                >
                  <X aria-hidden />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto">
              <AppFrame key={open.id} id={open.id} title={open.name} height={open.height} />
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

/** The tile's picture: the illustration the factory drew for this app, or a plain placeholder. */
function AppArt({ app }: { app: LibraryApp }) {
  if (app.hasArt) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a generated SVG, served by our own route
      <img
        src={`/api/apps/${app.id}/art`}
        alt=""
        width={320}
        height={200}
        className="aspect-[16/10] w-full bg-muted object-cover"
      />
    );
  }
  return (
    <span className="grid aspect-[16/10] w-full place-items-center bg-muted bg-[radial-gradient(60%_60%_at_50%_45%,rgb(101_44_144/0.12),transparent_70%)]">
      <AppWindow className="size-10 text-muted-foreground/60" aria-hidden />
    </span>
  );
}
