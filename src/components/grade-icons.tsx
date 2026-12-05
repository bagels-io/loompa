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

/** An Oompa-Loompa: orange face, white eyebrows, a swirl of green hair. The effort grade (more
 * faces, more work). In colour, unlike the other grades; an unfilled one is a faded grey. */
export function LoompaFace({ className, filled = true }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-4", !filled && "opacity-25 grayscale", className)}>
      {/* hair: a round green mop with the curl on top */}
      <ellipse cx="12" cy="12.6" rx="9.6" ry="8.2" fill="#2f9e44" />
      <circle cx="12" cy="4.2" r="2.9" fill="#2f9e44" />
      <path
        d="M12.9 3.3a1 1 0 1 0-.6 1.9 1.9 1.9 0 0 0 1.6-2.6"
        fill="none"
        stroke="#1d6e2c"
        strokeWidth=".9"
        strokeLinecap="round"
      />
      {/* face */}
      <circle cx="12" cy="14.6" r="6.9" fill="#ef8a3c" />
      {/* white eyebrows */}
      <path
        d="M7.9 11.6q1.4-1 2.8 0M13.3 11.6q1.4-1 2.8 0"
        fill="none"
        stroke="#fff"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="9.4" cy="13.5" r="1" fill="#302326" />
      <circle cx="14.6" cy="13.5" r="1" fill="#302326" />
      <path d="M9 16.6c1.7 1.8 4.3 1.8 6 0" fill="none" stroke="#302326" strokeWidth="1.3" strokeLinecap="round" />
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
        <span className="text-sm font-medium" title={g.hint}>
          {g.label}
        </span>
        <span className="flex gap-1" role="img" aria-label={`${g.label} ${score} of 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n}>{g.icon({ filled: n <= score, className: "size-6" })}</span>
          ))}
        </span>
      </div>
      {why && <p className="text-xs text-muted-foreground">{why}</p>}
    </div>
  );
}
