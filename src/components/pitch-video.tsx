"use client";

import { Play } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

/**
 * The pitch video behind a cover: the app icon, the title and a play button. The video's own first
 * frame is a blank cream gradient, which looked like nothing was there. One click starts it, with
 * the browser's own controls from then on.
 */
export function PitchVideo({ src }: { src: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  function start() {
    setStarted(true);
    void video.current?.play();
  }

  return (
    <div className="relative size-full">
      <video
        ref={video}
        src={src}
        controls={started}
        playsInline
        preload="metadata"
        className="size-full"
        aria-label="The 90-second pitch"
      />
      {!started && (
        <button
          type="button"
          onClick={start}
          data-sound="sparkle"
          aria-label="Play the 90-second pitch"
          className="group absolute inset-0 grid place-items-center bg-plum bg-[radial-gradient(60%_60%_at_50%_45%,rgb(101_44_144/0.55),transparent_75%)] p-6 text-center focus-visible:outline-none"
        >
          <span className="grid justify-items-center gap-2 sm:gap-5">
            <span className="relative">
              <Image
                src="/icon.png"
                alt=""
                width={160}
                height={160}
                priority={false}
                className="size-16 drop-shadow-2xl sm:size-40"
              />
              <span className="absolute -right-2 -bottom-2 grid size-9 place-items-center rounded-full bg-gold text-plum shadow-xl ring-4 ring-plum transition group-hover:scale-110 group-focus-visible:ring-lavender sm:-right-3 sm:-bottom-3 sm:size-16">
                <Play aria-hidden className="size-4 translate-x-0.5 fill-current sm:size-7" />
              </span>
            </span>
            <span className="font-heading text-xl text-[#faf7ef] sm:text-3xl">The 90-second pitch</span>
            <span className="hidden text-sm text-lavender/80 sm:block sm:text-base">How loompa works, start to finish</span>
          </span>
        </button>
      )}
    </div>
  );
}
