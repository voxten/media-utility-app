// Custom non-Fluent primitives, Bento Grid layout building blocks,
// and reference micro-widgets (Pulse, Accord, Criterion, Voxwell, Splice).

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ChevronRightIcon, FolderIcon, PauseIcon, PlayIcon, SearchIcon } from "./icons";
import "./redesign.css";

export type RedesignTheme = "dark" | "light";
export type RedesignDirection = "carbon" | "atelier" | "workbench";
export type RedesignDensity = "comfortable" | "compact";
export type ColSpan = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 12;
export type Tone = "default" | "elevated" | "inset" | "dashed" | "hero";

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export interface RedesignRootProps {
  theme: RedesignTheme;
  direction?: RedesignDirection;
  density?: RedesignDensity;
  className?: string;
  children: ReactNode;
}

export function RedesignRoot({
  theme,
  direction = "carbon",
  density = "comfortable",
  className,
  children,
}: RedesignRootProps) {
  return (
    <div
      className={cx("rd-root", className)}
      data-rd-theme={theme}
      data-rd-dir={direction}
      data-rd-density={density}
    >
      {children}
    </div>
  );
}

export function BentoGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("rd-bento-grid", className)}>{children}</div>;
}

export interface BentoCardProps {
  colSpan?: ColSpan;
  rowSpan?: 1 | 2;
  kicker?: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  headerRight?: ReactNode;
  footer?: ReactNode;
  tone?: Tone;
  padding?: "normal" | "sm" | "none";
  interactive?: boolean;
  onClick?: () => void;
  className?: string;
  children?: ReactNode;
}

export function BentoCard({
  colSpan = 12,
  rowSpan = 1,
  kicker,
  title,
  subtitle,
  headerRight,
  footer,
  tone = "default",
  padding = "normal",
  interactive,
  onClick,
  className,
  children,
}: BentoCardProps) {
  const hasHeader = Boolean(kicker || title || subtitle || headerRight);
  const classes = cx(
    "rd-card",
    `rd-col-${colSpan}`,
    rowSpan === 2 && "rd-row-2",
    tone !== "default" && `is-tone-${tone}`,
    padding === "sm" && "is-pad-sm",
    padding === "none" && "is-pad-none",
    interactive && "is-interactive",
    className,
  );

  const inner = (
    <>
      {hasHeader && (
        <div className="rd-card-head">
          <div className="rd-card-head-titles">
            {kicker && <div className="rd-kicker">{kicker}</div>}
            {title && <h3 className="rd-card-title">{title}</h3>}
            {subtitle && <div className="rd-card-sub">{subtitle}</div>}
          </div>
          {headerRight && <div className="rd-card-right">{headerRight}</div>}
        </div>
      )}
      {children != null && <div className="rd-card-body">{children}</div>}
      {footer && <div className="rd-card-foot">{footer}</div>}
    </>
  );

  if (interactive) {
    return (
      <button type="button" className={classes} onClick={onClick}>
        {inner}
      </button>
    );
  }
  return <section className={classes}>{inner}</section>;
}

/* ---------- Buttons & Small Elements ---------- */

export interface RdButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "subtle";
  size?: "sm" | "md" | "lg";
  block?: boolean;
  iconOnly?: boolean;
}

export function RdButton({
  variant = "secondary",
  size = "md",
  block,
  iconOnly,
  className,
  type = "button",
  ...rest
}: RdButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "rd-btn",
        `rd-btn-${variant}`,
        `rd-btn-${size}`,
        block && "rd-btn-block",
        iconOnly && "rd-btn-icon",
        className,
      )}
      {...rest}
    />
  );
}

export function RdKbd({ children, onDark }: { children: ReactNode; onDark?: boolean }) {
  return <span className={cx("rd-kbd", onDark && "rd-kbd-on-dark")}>{children}</span>;
}

export function RdBadge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "sage" | "amber" | "coral" | "accent";
  children: ReactNode;
}) {
  return <span className={cx("rd-badge", tone !== "neutral" && `rd-badge-${tone}`)}>{children}</span>;
}

export function RdStatusDot({
  tone = "sage",
  live,
}: {
  tone?: "sage" | "amber" | "coral" | "muted";
  live?: boolean;
}) {
  return <span className={cx("rd-status-dot", `is-${tone}`, live && "is-live")} />;
}

export function RdSearchButton({
  label,
  shortcut = "Ctrl+K",
  onClick,
}: {
  label: string;
  shortcut?: string;
  onClick?: () => void;
}) {
  return (
    <button type="button" className="rd-search-btn" onClick={onClick}>
      <SearchIcon size={14} />
      <span className="rd-truncate">{label}</span>
      <RdKbd>{shortcut}</RdKbd>
    </button>
  );
}

/* ---------- Form Controls ---------- */

export function RdSegmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="rd-segmented" role="tablist">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="tab"
          aria-selected={value === opt.value}
          className={cx("rd-segmented-btn", value === opt.value && "is-active")}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function RdSwitch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <div
      className="rd-switch-row"
      role="switch"
      aria-checked={checked}
      tabIndex={0}
      onClick={() => onChange(!checked)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onChange(!checked);
        }
      }}
    >
      <div className="rd-switch-text">
        <span className="rd-switch-label">{label}</span>
        {hint && <span className="rd-switch-hint">{hint}</span>}
      </div>
      <span className={cx("rd-switch", checked && "is-on")} aria-hidden="true">
        <span className="rd-switch-thumb" />
      </span>
    </div>
  );
}

export function RdSlider({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (val: number) => string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="rd-slider-wrap">
      <div className="rd-slider-head">
        <span className="rd-slider-label">{label}</span>
        <span className="rd-slider-val">{format ? format(value) : value}</span>
      </div>
      <input
        className="rd-slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function RdPillGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="rd-pills">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={cx("rd-chip", value === opt.value && "is-active")}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function RdPathBar({
  path,
  actionLabel,
  onAction,
}: {
  path: string;
  actionLabel: string;
  onAction?: () => void;
}) {
  return (
    <div className="rd-path-bar">
      <FolderIcon size={14} className="rd-dim" />
      <span className="rd-path-text" title={path}>
        {path}
      </span>
      <RdButton size="sm" variant="ghost" onClick={onAction}>
        {actionLabel}
      </RdButton>
    </div>
  );
}

/* ---------- Reference Micro-Widgets ---------- */

const DEFAULT_HEATMAP = [
  0, 0, 1, 2, 3, 2, 4, 3, 2, 1, 0, 0, 1, 2, 1, 0,
  0, 1, 2, 3, 4, 3, 3, 4, 3, 2, 1, 0, 1, 3, 2, 0,
  0, 0, 1, 3, 4, 4, 2, 3, 4, 3, 2, 1, 2, 2, 1, 0,
  1, 1, 2, 4, 3, 4, 4, 4, 3, 2, 2, 1, 1, 1, 0, 0,
  0, 1, 3, 2, 4, 3, 4, 2, 3, 4, 2, 1, 0, 1, 1, 0,
  0, 0, 2, 3, 3, 4, 3, 3, 2, 2, 1, 0, 0, 0, 0, 0,
  0, 0, 1, 2, 2, 3, 4, 2, 1, 2, 1, 0, 0, 0, 0, 0,
];

export function PulseHeatmap({
  data = DEFAULT_HEATMAP,
  lowLabel = "Low",
  highLabel = "High",
}: {
  data?: number[];
  lowLabel?: string;
  highLabel?: string;
}) {
  return (
    <div>
      <div className="rd-heatmap-grid" aria-hidden="true">
        {data.map((level, idx) => (
          <div key={idx} className={cx("rd-heatmap-cell", level > 0 && `lv-${Math.min(4, level)}`)} />
        ))}
      </div>
      <div className="rd-heatmap-axis">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>23</span>
        <span className="rd-heatmap-legend">
          <span>{lowLabel}</span>
          <span className="rd-heatmap-swatch" style={{ background: "var(--rd-heat-0)" }} />
          <span className="rd-heatmap-swatch" style={{ background: "var(--rd-heat-2)" }} />
          <span className="rd-heatmap-swatch" style={{ background: "var(--rd-heat-4)" }} />
          <span>{highLabel}</span>
        </span>
      </div>
    </div>
  );
}

export function AccordTickBar({
  headline,
  sub,
  percent,
  sage,
}: {
  headline: string;
  sub?: string;
  percent: number;
  sage?: boolean;
}) {
  const totalTicks = 36;
  const clamped = Math.max(0, Math.min(100, percent));
  const filled = Math.round((clamped / 100) * totalTicks);
  return (
    <div className="rd-tick-wrap">
      <div className="rd-tick-head">
        <div>
          <span className="rd-tick-big">{headline}</span>
          {sub && <span className="rd-tick-of">{sub}</span>}
        </div>
        <span className={cx("rd-tick-pct", sage && "rd-sage")}>{clamped.toFixed(1)}%</span>
      </div>
      <div className="rd-tick-bars" aria-hidden="true">
        {Array.from({ length: totalTicks }).map((_, i) => (
          <span
            key={i}
            className={cx(
              "rd-tick-bar",
              i % 3 === 1 && "is-short",
              i < filled && "is-filled",
              i < filled && sage && "is-sage",
            )}
          />
        ))}
      </div>
    </div>
  );
}

export function ProgressRing({
  size = 20,
  percent,
  tone = "ink",
}: {
  size?: number;
  percent: number;
  tone?: "ink" | "sage" | "amber" | "coral";
}) {
  const stroke = 2.2;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, percent)) / 100) * c;
  const colorMap = {
    ink: "var(--rd-ink)",
    sage: "var(--rd-sage)",
    amber: "var(--rd-amber)",
    coral: "var(--rd-coral)",
  };
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--rd-border-strong)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={colorMap[tone]}
        strokeWidth={stroke}
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

const WAVE_HEIGHTS = [
  24, 38, 62, 48, 86, 54, 34, 72, 92, 60, 44, 78, 52, 30, 68, 88, 74, 42, 96, 62,
  40, 76, 54, 28, 64, 82, 46, 36, 58, 70, 48, 32, 80, 66, 44, 26, 60, 76, 52, 38,
  48, 64, 36, 22,
];

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function VoxwellWaveform({
  title,
  meta,
  durationSec = 25,
  progress,
  playing,
  onTogglePlay,
  onSeek,
  compact,
}: {
  title: string;
  meta: string;
  durationSec?: number;
  progress: number;
  playing: boolean;
  onTogglePlay: () => void;
  onSeek: (nextProgress: number) => void;
  compact?: boolean;
}) {
  const bars = compact ? WAVE_HEIGHTS.slice(0, 28) : WAVE_HEIGHTS;
  const activeIdx = Math.floor(progress * bars.length);
  return (
    <div className="rd-wave-box">
      <div className="rd-wave-top">
        <button type="button" className="rd-wave-play" onClick={onTogglePlay} aria-label={playing ? "Pause" : "Play"}>
          {playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
        </button>
        <div className="rd-col" style={{ gap: 1, flex: "1 1 0" }}>
          <span className="rd-truncate" style={{ fontWeight: 650, fontSize: 13 }}>
            {title}
          </span>
          <span className="rd-truncate rd-dim" style={{ fontSize: 11.5 }}>
            {meta}
          </span>
        </div>
      </div>
      <div className="rd-wave-bars" style={compact ? { height: 28 } : undefined}>
        {bars.map((h, i) => (
          <button
            key={i}
            type="button"
            className={cx("rd-wave-bar", i <= activeIdx && "is-played")}
            style={{ height: `${h}%`, border: "none", padding: 0 }}
            onClick={() => onSeek((i + 1) / bars.length)}
            aria-label={`Seek ${Math.round(((i + 1) / bars.length) * 100)}%`}
          />
        ))}
      </div>
      <div className="rd-wave-times">
        <span>{fmtSec(durationSec * progress)}</span>
        <span>{fmtSec(durationSec)}</span>
      </div>
    </div>
  );
}

const DEFAULT_ACTIVITY = [26, 22, 18, 16, 24, 38, 46, 54, 72, 86, 80, 62, 74, 88, 94, 78, 60, 48, 38, 28];

export function SpliceActivityBars({
  values = DEFAULT_ACTIVITY,
  warnIndex = 11,
  leftLabel,
  rightLabel,
}: {
  values?: number[];
  warnIndex?: number;
  leftLabel?: string;
  rightLabel?: string;
}) {
  return (
    <div className="rd-col" style={{ gap: 6 }}>
      <div className="rd-activity-bars" aria-hidden="true">
        {values.map((v, i) => (
          <div
            key={i}
            className={cx("rd-activity-bar", i === warnIndex && "is-warn")}
            style={{ height: `${Math.max(14, Math.min(100, v))}%` }}
          />
        ))}
      </div>
      <div className="rd-heatmap-axis" style={{ marginTop: 0 }}>
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>23</span>
      </div>
      {(leftLabel || rightLabel) && (
        <div className="rd-row-between" style={{ fontSize: 11.5 }}>
          <span className="rd-muted rd-mono">{leftLabel}</span>
          <span className="rd-dim rd-mono">{rightLabel}</span>
        </div>
      )}
    </div>
  );
}

export function SplicePipeline({ steps }: { steps: Array<{ label: string; accent?: boolean }> }) {
  return (
    <div className="rd-pipeline">
      {steps.map((step, i) => (
        <div key={`${step.label}-${i}`} className="rd-row" style={{ gap: 6 }}>
          <span className={cx("rd-pipeline-node", step.accent && "is-accent")}>{step.label}</span>
          {i < steps.length - 1 && (
            <span className="rd-pipeline-sep">
              <ChevronRightIcon size={12} />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- Offline Inline SVG Artwork (zero external requests) ---------- */

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const SAMPLE_ART = {
  architecture: svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f2937"/><stop offset="0.55" stop-color="#4b5e72"/><stop offset="1" stop-color="#c9a581"/></linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5c989"/><stop offset="1" stop-color="#b46d3d"/></linearGradient>
      </defs>
      <rect width="800" height="500" fill="url(#sky)"/>
      <circle cx="640" cy="145" r="56" fill="#f7e2b5" opacity="0.9"/>
      <rect x="0" y="370" width="800" height="130" fill="#182026"/>
      <rect x="115" y="165" width="380" height="215" rx="4" fill="#15191f"/>
      <rect x="135" y="185" width="160" height="110" fill="url(#glass)" opacity="0.92"/>
      <rect x="315" y="185" width="160" height="110" fill="#232c37"/>
      <rect x="325" y="195" width="66" height="90" fill="url(#glass)" opacity="0.72"/>
      <rect x="401" y="195" width="66" height="90" fill="url(#glass)" opacity="0.5"/>
      <rect x="455" y="215" width="235" height="165" fill="#22252b"/>
      <rect x="478" y="242" width="188" height="106" fill="url(#glass)" opacity="0.9"/>
      <path d="M478 242h188M540 242v106M602 242v106" stroke="#1b1e23" stroke-width="5"/>
      <rect x="85" y="366" width="635" height="16" fill="#0f1419"/>
      <path d="M135 390h520l-28 50H165z" fill="#2b211a" opacity="0.45"/>
      <rect x="155" y="388" width="140" height="18" fill="#f5c989" opacity="0.16"/>
      <rect x="478" y="388" width="188" height="22" fill="#f5c989" opacity="0.22"/>
    </svg>`,
  ),
  alpine: svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17313d"/><stop offset="0.6" stop-color="#3c6e71"/><stop offset="1" stop-color="#9dc3b8"/></linearGradient>
      </defs>
      <rect width="800" height="500" fill="url(#g)"/>
      <circle cx="590" cy="128" r="46" fill="#efe6c8"/>
      <path d="M0 365 190 195l130 105 155-150 185 165 140-90v275H0z" fill="#24464b"/>
      <path d="M0 405 145 280l140 85 180-130 195 145 140-75v195H0z" fill="#172d32"/>
      <path d="M0 435h800v65H0z" fill="#101f23"/>
    </svg>`,
  ),
  studio: svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
      <defs>
        <linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#221e2b"/><stop offset="0.55" stop-color="#4e3e63"/><stop offset="1" stop-color="#d28e6b"/></linearGradient>
      </defs>
      <rect width="800" height="500" fill="url(#s)"/>
      <circle cx="400" cy="240" r="145" fill="#f2d2b3" opacity="0.18"/>
      <circle cx="400" cy="240" r="95" fill="#f6c792" opacity="0.28"/>
      <rect x="230" y="340" width="340" height="16" rx="8" fill="#15131a"/>
      <rect x="290" y="210" width="220" height="130" rx="18" fill="#18161e"/>
      <circle cx="400" cy="275" r="42" fill="#2d2938" stroke="#e4b386" stroke-width="5"/>
      <circle cx="400" cy="275" r="18" fill="#141219"/>
    </svg>`,
  ),
  botanical: svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
      <defs>
        <linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#192820"/><stop offset="1" stop-color="#3c6e55"/></linearGradient>
      </defs>
      <rect width="800" height="500" fill="url(#b)"/>
      <path d="M120 500C180 300 320 140 520 60C460 220 340 380 120 500Z" fill="#6cc595" opacity="0.55"/>
      <path d="M260 500C300 320 470 190 680 145C600 300 460 420 260 500Z" fill="#a8e4c2" opacity="0.45"/>
      <path d="M80 410C220 270 420 250 720 300C520 410 300 460 80 410Z" fill="#274c39" opacity="0.8"/>
    </svg>`,
  ),
  night: svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
      <defs>
        <linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1220"/><stop offset="1" stop-color="#2c2f4f"/></linearGradient>
      </defs>
      <rect width="800" height="500" fill="url(#n)"/>
      <rect x="60" y="210" width="90" height="290" fill="#17192b"/>
      <rect x="170" y="130" width="120" height="370" fill="#131526"/>
      <rect x="310" y="185" width="140" height="315" fill="#191c31"/>
      <rect x="470" y="95" width="130" height="405" fill="#121424"/>
      <rect x="620" y="200" width="125" height="300" fill="#181b2f"/>
      <rect x="195" y="160" width="14" height="10" fill="#f0c878"/>
      <rect x="225" y="190" width="14" height="10" fill="#8fa7ff"/>
      <rect x="500" y="135" width="16" height="10" fill="#f0c878"/>
      <rect x="540" y="180" width="16" height="10" fill="#f0c878"/>
      <rect x="345" y="230" width="18" height="10" fill="#6cc595"/>
    </svg>`,
  ),
};
