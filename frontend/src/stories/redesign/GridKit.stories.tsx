import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRedesignCopy } from "./copy";
import { DownloadIcon, PlusIcon, SparklesIcon } from "./icons";
import {
  AccordTickBar,
  BentoCard,
  BentoGrid,
  ProgressRing,
  PulseHeatmap,
  RdBadge,
  RdButton,
  RdPathBar,
  RdPillGroup,
  RdSegmented,
  RdSlider,
  RdStatusDot,
  RdSwitch,
  RedesignRoot,
  SpliceActivityBars,
  SplicePipeline,
  VoxwellWaveform,
  type RedesignTheme,
} from "./primitives";

function themeFromGlobals(globals: Record<string, unknown>): RedesignTheme {
  return globals.theme === "light" ? "light" : "dark";
}

function CompareView({ theme }: { theme: RedesignTheme }) {
  const copy = useRedesignCopy();
  return (
    <RedesignRoot theme={theme} direction="carbon">
      <div className="rd-shell-standalone rd-workspace" style={{ height: "auto", overflow: "visible" }}>
        <div className="rd-page-inner">
          <header className="rd-page-header">
            <div>
              <h1 className="rd-page-title rd-page-title-serif">{copy.kit.compareTitle}</h1>
              <p className="rd-page-sub">{copy.kit.compareSub}</p>
            </div>
          </header>

          <BentoGrid>
            {/* Old layout wireframe */}
            <BentoCard colSpan={6} kicker={copy.kit.oldLabel} subtitle={copy.kit.oldDesc}>
              <div className="rd-compare-old">
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div className="rd-wire-box" style={{ height: 150 }}>
                    <span className="rd-wire-title">Preview Panel</span>
                    <span>Tall generic card stacked above queue</span>
                  </div>
                  <div className="rd-wire-box" style={{ height: 64 }}>
                    <span className="rd-wire-title">FileStrip Panel</span>
                    <span>Same visual weight, flat grey border</span>
                  </div>
                  <div className="rd-wire-box" style={{ height: 52 }}>
                    <span className="rd-wire-title">ActionBar (docked bottom)</span>
                    <span>Locked strip across entire window</span>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div className="rd-wire-box" style={{ height: 224 }}>
                    <span className="rd-wire-title">Options Column (360px)</span>
                    <span>RadioGroup + Select + Slider + OutputFolder all dumped inside one tall Panel.</span>
                  </div>
                </div>
              </div>
            </BentoCard>

            {/* New Bento grid wireframe */}
            <BentoCard colSpan={6} tone="hero" kicker={copy.kit.newLabel} subtitle={copy.kit.newDesc}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
                  gap: 8,
                  padding: 12,
                  borderRadius: 12,
                  background: "var(--rd-surface-inset)",
                  border: "1px solid var(--rd-border-strong)",
                }}
              >
                <div
                  className="rd-card is-pad-sm"
                  style={{ gridColumn: "span 8", gridRow: "span 2", minHeight: 162, boxShadow: "none" }}
                >
                  <span className="rd-kicker">COL 8 · ROW 2</span>
                  <strong style={{ fontSize: 13 }}>Hero Compare Stage</strong>
                  <span className="rd-dim" style={{ fontSize: 11.5 }}>
                    Dominant visual focus with live split handle
                  </span>
                </div>
                <div className="rd-card is-pad-sm" style={{ gridColumn: "span 4", boxShadow: "none" }}>
                  <span className="rd-kicker">COL 4</span>
                  <strong style={{ fontSize: 12 }}>Live Savings</strong>
                  <span className="rd-sage rd-mono" style={{ fontSize: 12 }}>
                    −87%
                  </span>
                </div>
                <div className="rd-card is-pad-sm" style={{ gridColumn: "span 4", boxShadow: "none" }}>
                  <span className="rd-kicker">COL 4</span>
                  <strong style={{ fontSize: 12 }}>Controls</strong>
                  <span className="rd-dim" style={{ fontSize: 11 }}>
                    Segmented + Slider
                  </span>
                </div>
                <div className="rd-card is-pad-sm" style={{ gridColumn: "span 8", boxShadow: "none" }}>
                  <span className="rd-kicker">COL 8</span>
                  <strong style={{ fontSize: 12 }}>Filmstrip Queue (5 cards)</strong>
                </div>
                <div
                  className="rd-card is-pad-sm"
                  style={{
                    gridColumn: "span 4",
                    background: "var(--rd-cta-bg)",
                    color: "var(--rd-cta-ink)",
                    boxShadow: "none",
                  }}
                >
                  <strong style={{ fontSize: 12 }}>COL 4 · Run CTA</strong>
                </div>
              </div>
            </BentoCard>
          </BentoGrid>
        </div>
      </div>
    </RedesignRoot>
  );
}

function ControlsShowcase({ theme }: { theme: RedesignTheme }) {
  const copy = useRedesignCopy();
  const [seg, setSeg] = useState<"a" | "b" | "c">("a");
  const [sw1, setSw1] = useState(true);
  const [sw2, setSw2] = useState(false);
  const [slider, setSlider] = useState(74);
  const [pill, setPill] = useState("webp");

  return (
    <RedesignRoot theme={theme} direction="carbon">
      <div className="rd-shell-standalone rd-workspace" style={{ height: "auto", overflow: "visible" }}>
        <div className="rd-page-inner">
          <header className="rd-page-header">
            <div>
              <h1 className="rd-page-title rd-page-title-serif">{copy.kit.panelsTitle}</h1>
              <p className="rd-page-sub">{copy.kit.panelsSub}</p>
            </div>
          </header>

          <BentoGrid>
            <BentoCard colSpan={4} kicker="Default" title="Standard Bento Card">
              <div className="rd-row-wrap">
                <RdButton variant="primary">
                  <PlusIcon size={14} />
                  Primary CTA
                </RdButton>
                <RdButton variant="secondary">Secondary</RdButton>
                <RdButton variant="ghost">Ghost</RdButton>
                <RdButton variant="subtle">Subtle</RdButton>
              </div>
              <div className="rd-row-wrap">
                <RdBadge>Default</RdBadge>
                <RdBadge tone="sage">−84%</RdBadge>
                <RdBadge tone="amber">Pending</RdBadge>
                <RdBadge tone="coral">Error</RdBadge>
                <RdBadge tone="accent">NVENC</RdBadge>
              </div>
            </BentoCard>

            <BentoCard colSpan={4} tone="elevated" kicker="Elevated" title="Form Controls">
              <RdSegmented
                value={seg}
                onChange={setSeg}
                options={[
                  { value: "a", label: "Smart" },
                  { value: "b", label: "Lossless" },
                  { value: "c", label: "Limit" },
                ]}
              />
              <RdSlider label="Quality" value={slider} min={0} max={100} format={(v) => `${v}%`} onChange={setSlider} />
              <RdPillGroup
                value={pill}
                onChange={setPill}
                options={[
                  { value: "webp", label: "WebP" },
                  { value: "jpeg", label: "JPEG" },
                  { value: "png", label: "PNG" },
                  { value: "avif", label: "AVIF" },
                ]}
              />
            </BentoCard>

            <BentoCard colSpan={4} tone="inset" kicker="Inset" title="Switches & Paths">
              <RdSwitch checked={sw1} onChange={setSw1} label="Hardware encoding" hint="Use GPU NVENC when available" />
              <RdSwitch checked={sw2} onChange={setSw2} label="SponsorBlock" hint="Skip sponsor segments automatically" />
              <RdPathBar path="D:\Media\Exports\Studio" actionLabel={copy.compressor.change} />
            </BentoCard>

            <BentoCard colSpan={6} tone="hero" kicker="Hero surface" title="Accent-washed feature tile">
              <div className="rd-row" style={{ gap: 10 }}>
                <SparklesIcon size={18} />
                <span className="rd-muted">Used for primary entry points like Quick Start or URL Probe.</span>
              </div>
            </BentoCard>

            <BentoCard colSpan={6} tone="dashed" kicker="Dashed drop zone" title="Drop files or browse">
              <div className="rd-row" style={{ gap: 10 }}>
                <DownloadIcon size={18} className="rd-dim" />
                <span className="rd-dim">PNG, JPEG, WebP, MP4, MOV, MKV, PDF</span>
              </div>
            </BentoCard>
          </BentoGrid>
        </div>
      </div>
    </RedesignRoot>
  );
}

function WidgetsShowcase({ theme }: { theme: RedesignTheme }) {
  const copy = useRedesignCopy();
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0.5);

  return (
    <RedesignRoot theme={theme} direction="carbon">
      <div className="rd-shell-standalone rd-workspace" style={{ height: "auto", overflow: "visible" }}>
        <div className="rd-page-inner">
          <header className="rd-page-header">
            <div>
              <h1 className="rd-page-title rd-page-title-serif">{copy.kit.widgetsTitle}</h1>
              <p className="rd-page-sub">{copy.kit.widgetsSub}</p>
            </div>
          </header>

          <BentoGrid>
            <BentoCard colSpan={4} kicker="Pulse DNA" title="Dot-Matrix Heatmap">
              <PulseHeatmap />
            </BentoCard>

            <BentoCard colSpan={4} kicker="Accord DNA" title="36-Tick Vertical Gauge">
              <AccordTickBar headline="1.84 GB" sub="of 2.5 GB" percent={73.6} sage />
              <div className="rd-divider" />
              <div className="rd-row-wrap" style={{ gap: 16 }}>
                <div className="rd-row" style={{ gap: 6 }}>
                  <ProgressRing size={26} percent={64} tone="ink" />
                  <span className="rd-mono">64%</span>
                </div>
                <div className="rd-row" style={{ gap: 6 }}>
                  <ProgressRing size={26} percent={92} tone="sage" />
                  <span className="rd-mono">92%</span>
                </div>
                <div className="rd-row" style={{ gap: 6 }}>
                  <ProgressRing size={26} percent={41} tone="amber" />
                  <span className="rd-mono">41%</span>
                </div>
                <div className="rd-row" style={{ gap: 6 }}>
                  <RdStatusDot tone="sage" live />
                  <span>Live</span>
                </div>
              </div>
            </BentoCard>

            <BentoCard colSpan={4} kicker="Splice DNA" title="24h Activity & Pipeline">
              <SpliceActivityBars leftLabel="300 runs" rightLabel="1 retry" />
              <div className="rd-divider" />
              <SplicePipeline
                steps={[
                  { label: "MOV 4K" },
                  { label: "NVENC H.265", accent: true },
                  { label: "MP4 1080p" },
                ]}
              />
            </BentoCard>

            <BentoCard colSpan={12} kicker="Voxwell DNA" title="Interactive Waveform Player">
              <VoxwellWaveform
                title="Opening credits"
                meta="Sienna · 1.0× · Click any bar to seek"
                durationSec={25}
                progress={progress}
                playing={playing}
                onTogglePlay={() => setPlaying((p) => !p)}
                onSeek={setProgress}
              />
            </BentoCard>
          </BentoGrid>
        </div>
      </div>
    </RedesignRoot>
  );
}

const meta = {
  title: "Redesign/04 Grid & Component Kit",
  tags: ["!autodocs"],
  parameters: { surface: "page" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const BeforeVsAfterLayout: Story = {
  render: (_args, context) => <CompareView theme={themeFromGlobals(context.globals)} />,
};

export const PanelsAndControls: Story = {
  render: (_args, context) => <ControlsShowcase theme={themeFromGlobals(context.globals)} />,
};

export const MicroDataWidgets: Story = {
  render: (_args, context) => <WidgetsShowcase theme={themeFromGlobals(context.globals)} />,
};
