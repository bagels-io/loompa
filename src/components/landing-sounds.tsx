"use client";

import { useEffect } from "react";
import { play, type Sound, unlock } from "@/lib/sounds";

/**
 * Wires the landing page's sounds to its markup, so the page itself stays a server component:
 * `data-sound="chime"` plays on click, `data-sound-in-view="rustle"` plays once as it scrolls into
 * view (only once the visitor has clicked or pressed a key: browsers keep pages silent until then).
 */
export function LandingSounds() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-sound]");
      if (el) play(el.dataset.sound as Sound, true);
    }
    document.addEventListener("click", onClick);
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });

    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          // Not played yet (no click so far): try again the next time it comes into view.
          if (play(el.dataset.soundInView as Sound)) seen.unobserve(el);
        }
      },
      { threshold: 0.4 },
    );
    document.querySelectorAll<HTMLElement>("[data-sound-in-view]").forEach((el) => seen.observe(el));

    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
      seen.disconnect();
    };
  }, []);
  return null;
}
