// Crisp circular progress ring for active and finished jobs.

export type ProgressTone = "ink" | "sage" | "amber" | "coral";

interface ProgressRingProps {
  size?: number;
  percent: number;
  tone?: ProgressTone;
  indeterminate?: boolean;
}

const TONE_COLOR: Record<ProgressTone, string> = {
  ink: "var(--ui-ink)",
  sage: "var(--ui-sage)",
  amber: "var(--ui-amber)",
  coral: "var(--ui-coral)",
};

export function ProgressRing({ size = 18, percent, tone = "ink", indeterminate }: ProgressRingProps) {
  const stroke = 2.2;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const value = indeterminate ? 28 : Math.max(0, Math.min(100, percent));
  const offset = c - (value / 100) * c;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={indeterminate ? "spin-animation" : undefined}
      style={{ flexShrink: 0, display: "block" }}
      aria-hidden="true"
    >
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ui-border-strong)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={TONE_COLOR[tone]}
        strokeWidth={stroke}
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}
