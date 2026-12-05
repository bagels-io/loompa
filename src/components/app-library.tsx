"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AppWindow, Maximize2, X } from "lucide-react";
import { AppFrame } from "@/components/app-frame";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type LibraryApp = {
  id: number;
  name: string;
  blurb: string;
  checks: { passed: number; total: number } | null;
  hasArt: boolean;
  hasEvidence: boolean;
  height?: number;
};

/** The app library: one tile per built app. A tile opens its app in a panel; from there it can go full screen. */
export function AppLibrary({ apps }: { apps: LibraryApp[] }) {
  const [open, setOpen] = useState<LibraryApp | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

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
          <li key={a.id}>
            <button
              type="button"
              onClick={() => setOpen(a)}
              className="group grid w-full overflow-hidden rounded-2xl border bg-card text-left shadow-xs transition-shadow hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <AppArt app={a} />
              <span className="grid gap-1 border-t p-4">
                <span className="flex items-center justify-between gap-3">
                  <span className="font-medium">{a.name}</span>
                  {a.checks && (
                    <Badge variant="secondary" className="font-mono">
                      {a.checks.passed}/{a.checks.total} checks
                    </Badge>
                  )}
                </span>
                {a.blurb && <span className="line-clamp-2 text-sm text-muted-foreground">{a.blurb}</span>}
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
            <div className="flex items-center justify-between gap-2 border-b border-[#ebe4d8] bg-[#f8f5ef] py-2 pr-2 pl-4">
              <p className="truncate font-medium">{open.name}</p>
              <div className="flex shrink-0 items-center gap-1">
                {open.hasEvidence && (
                  <a
                    href={`/api/apps/${open.id}/evidence`}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "text-muted-foreground")}
                  >
                    How it was checked
                  </a>
                )}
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
        className="aspect-[16/10] w-full bg-[#f8f5ef] object-cover"
      />
    );
  }
  return (
    <span className="grid aspect-[16/10] w-full place-items-center bg-[#f8f5ef] bg-[radial-gradient(60%_60%_at_50%_45%,rgb(249_115_22/0.14),transparent_70%)]">
      <AppWindow className="size-10 text-muted-foreground/60" aria-hidden />
    </span>
  );
}
