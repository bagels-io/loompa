"use client";

import { useEffect, useRef, useState } from "react";

/** A built app, live: the factory's one-file widget in an iframe that fits itself to the app's height. */
export function AppFrame({ id, title, height = 640 }: { id: number; title: string; height?: number }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [h, setH] = useState(height);

  useEffect(() => {
    // The widget tells its frame how tall its content is.
    const onMessage = (e: MessageEvent) => {
      const d = e.data as { source?: string; type?: string; height?: number } | null;
      if (e.source !== frame.current?.contentWindow || d?.source !== "softfac-widget" || d.type !== "height") return;
      if (typeof d.height === "number" && d.height > 0) setH(Math.min(Math.ceil(d.height), 4000));
    };
    window.addEventListener("message", onMessage);
    // The app may have loaded before this listener was there: ask it again.
    ask();
    return () => window.removeEventListener("message", onMessage);
  }, []);

  function ask() {
    frame.current?.contentWindow?.postMessage({ source: "softfac-host", type: "height?" }, "*");
  }

  return (
    <iframe
      ref={frame}
      src={`/api/apps/${id}/widget`}
      title={title}
      onLoad={ask}
      className="block w-full border-0 bg-background"
      style={{ height: h }}
    />
  );
}
