/** The app icon unwrapping from its gold foil, once: a GIF that plays a single time (under 3 s) and stays on
 *  the open icon (public/landing/unwrap.gif, from pitch/art/loompa-unwrap.png). Short and never repeating,
 *  so it plays for everyone, reduced motion included. */
export function UnwrapIcon({ label, className = "" }: { label: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- an animated GIF that next/image would flatten
  return (
    <img src="/landing/unwrap.gif" alt={label} width={384} height={384} fetchPriority="high" className={className} />
  );
}
