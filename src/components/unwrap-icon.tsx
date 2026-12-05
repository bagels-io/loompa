/** The app icon unwrapping from its gold foil, once: a GIF that plays a single time and stays on the open
 *  icon (public/landing/unwrap.gif, from pitch/art/loompa-unwrap.png). Reduced motion: the still icon. */
export function UnwrapIcon({ label, className = "" }: { label: string; className?: string }) {
  return (
    <picture className="shrink-0">
      <source srcSet="/icon.png" media="(prefers-reduced-motion: reduce)" />
      <img src="/landing/unwrap.gif" alt={label} width={384} height={384} fetchPriority="high" className={className} />
    </picture>
  );
}
