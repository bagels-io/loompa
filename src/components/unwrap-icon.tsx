"use client";

import { useEffect, useState } from "react";

const FRAMES = "/landing/unwrap-frames.webp";

/** The app icon unwrapping from its gold foil, once. It waits for the frames to load first, so a slow
 *  connection still sees the whole unwrap rather than only the last frame. Styles in globals.css. */
export function UnwrapIcon({ label, className = "" }: { label: string; className?: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const img = new Image();
    img.onload = () => setReady(true);
    img.src = FRAMES;
  }, []);
  return <div role="img" aria-label={label} className={`unwrap-icon ${ready ? "unwrap-play" : ""} ${className}`} />;
}
