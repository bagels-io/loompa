import { Eye } from "lucide-react";
import { cn } from "@/lib/utils";

type IconProps = { className?: string; filled?: boolean };

/** A chocolate bar, half out of its wrapper: the impact grade. */
export function ChocolateBar({ className, filled = true }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-4", !filled && "opacity-20", className)}>
      <g fill="currentColor">
        <rect x="5" y="2" width="6.5" height="5.5" rx="1.2" />
        <rect x="12.5" y="2" width="6.5" height="5.5" rx="1.2" />
        <rect x="5" y="8.5" width="6.5" height="5.5" rx="1.2" />
        <rect x="12.5" y="8.5" width="6.5" height="5.5" rx="1.2" />
        <path d="M4 15h16v5.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20.5Z" />
      </g>
      <path d="M4 15l3 2 3-2 4 2 3-2 3 2" fill="none" stroke="var(--color-card)" strokeWidth="1.2" />
    </svg>
  );
}

/** A small worker's face with a tuft of hair: the effort grade (more faces, more work). */
export function LoompaFace({ className, filled = true }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-4", !filled && "opacity-20", className)}>
      <path fill="currentColor" d="M8 6.2c-.6-1.8.6-3.6 2-3.2.4-1.3 2.4-1.3 2.8 0 1.6-.6 3 1.2 2.4 3.2Z" />
      <circle cx="12" cy="13.5" r="8" fill="currentColor" />
      <circle cx="9" cy="12.3" r="1.25" fill="var(--color-card)" />
      <circle cx="15" cy="12.3" r="1.25" fill="var(--color-card)" />
      <path
        d="M8.6 15.8c1.9 2 4.9 2 6.8 0"
        fill="none"
        stroke="var(--color-card)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Lucide({ Icon, className, filled = true }: IconProps & { Icon: typeof Eye }) {
  return (
    <Icon
      aria-hidden
      className={cn("size-4", !filled && "opacity-20", className)}
      fill={filled ? "currentColor" : "none"}
      stroke={filled ? "var(--color-card)" : "currentColor"}
    />
  );
}

export const GRADES = {
  impact: {
    label: "Impact",
    hint: "How much time or hassle it saves",
    icon: (p: IconProps) => <ChocolateBar {...p} />,
  },
  effort: {
    label: "Effort",
    hint: "How much work it is to build",
    icon: (p: IconProps) => <LoompaFace {...p} />,
  },
  confidence: {
    label: "Confidence",
    hint: "How sure loompa is the need is real",
    icon: (p: IconProps) => <Lucide Icon={Eye} {...p} />,
  },
} as const;

export type GradeKind = keyof typeof GRADES;

/** One grade: five icons, the filled ones counting the score, and the reason under them. */
export function Grade({ kind, score, why }: { kind: GradeKind; score: number; why: string }) {
  const g = GRADES[kind];
  return (
    <div className="grid gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium" title={g.hint}>
          {g.label}
        </span>
        <span className="flex gap-0.5" role="img" aria-label={`${g.label} ${score} of 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n}>{g.icon({ filled: n <= score })}</span>
          ))}
        </span>
      </div>
      {why && <p className="text-xs text-muted-foreground">{why}</p>}
    </div>
  );
}
