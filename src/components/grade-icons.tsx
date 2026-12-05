import { cn } from "@/lib/utils";

type IconProps = { className?: string; filled?: boolean };

/**
 * The grade icons are pictures in public/grades/: a chocolate bar (impact), an Oompa-Loompa (effort: more
 * faces, more work) and an eye (confidence). An unfilled one is a faded grey copy.
 */
function Picture({ src, className, filled = true }: IconProps & { src: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny fixed-size icons, no need for next/image
    <img
      src={src}
      alt=""
      aria-hidden
      width={16}
      height={16}
      className={cn("size-4 object-contain", !filled && "opacity-25 grayscale", className)}
    />
  );
}

export const GRADES = {
  impact: {
    label: "Impact",
    hint: "How much time or hassle it saves",
    icon: (p: IconProps) => <Picture src="/grades/chocolate.webp" {...p} />,
  },
  effort: {
    label: "Effort",
    hint: "How much work it is to build",
    icon: (p: IconProps) => <Picture src="/grades/loompa.webp" {...p} />,
  },
  confidence: {
    label: "Confidence",
    hint: "How sure loompa is the need is real",
    icon: (p: IconProps) => <Picture src="/grades/eye.webp" {...p} />,
  },
} as const;

export type GradeKind = keyof typeof GRADES;

/** One grade: five icons, the filled ones counting the score, and the reason under them. */
export function Grade({ kind, score, why }: { kind: GradeKind; score: number; why: string }) {
  const g = GRADES[kind];
  return (
    <div className="grid gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium" title={g.hint}>
          {g.label}
        </span>
        <span className="flex gap-1" role="img" aria-label={`${g.label} ${score} of 5`}>
          {/* They pop in one by one (.grade-pop in globals.css). */}
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className="grade-pop" style={{ ["--i" as string]: n }}>
              {g.icon({ filled: n <= score, className: "size-6" })}
            </span>
          ))}
        </span>
      </div>
      {why && <p className="text-xs text-muted-foreground">{why}</p>}
    </div>
  );
}
