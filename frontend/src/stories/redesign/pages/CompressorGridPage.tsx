// Modular 5-card Bento Grid Image Compressor with interactive before/after split preview.

import { useEffect, useState } from "react";
import { useRedesignCopy } from "../copy";
import { ArrowRightIcon, CheckIcon, MinimizeIcon, PlusIcon, TrashIcon } from "../icons";
import {
  AccordTickBar,
  BentoCard,
  BentoGrid,
  RdBadge,
  RdButton,
  RdKbd,
  RdPathBar,
  RdPillGroup,
  RdSegmented,
  RdSlider,
  SAMPLE_ART,
} from "../primitives";

type CompressMode = "smart" | "lossless" | "target";
type OutputFmt = "original" | "webp" | "jpeg" | "png";

interface SampleImage {
  id: string;
  name: string;
  ext: string;
  dims: string;
  origKb: number;
  art: string;
}

const SAMPLE_IMAGES: SampleImage[] = [
  { id: "arch", name: "ashford_elevation_4k.png", ext: "PNG", dims: "3840 × 2160", origKb: 4820, art: SAMPLE_ART.architecture },
  { id: "alpine", name: "dolomites_sunrise.png", ext: "PNG", dims: "4096 × 2560", origKb: 5410, art: SAMPLE_ART.alpine },
  { id: "studio", name: "lens_hero_product.jpg", ext: "JPEG", dims: "3000 × 2000", origKb: 2140, art: SAMPLE_ART.studio },
  { id: "botan", name: "monstera_macro_raw.png", ext: "PNG", dims: "2880 × 1800", origKb: 3190, art: SAMPLE_ART.botanical },
  { id: "night", name: "tokyo_skyline_edit.jpg", ext: "JPEG", dims: "3840 × 2160", origKb: 2860, art: SAMPLE_ART.night },
];

function fmtKb(kb: number): string {
  return kb >= 1000 ? `${(kb / 1000).toFixed(2)} MB` : `${Math.round(kb)} KB`;
}

function estimateSize(origKb: number, mode: CompressMode, quality: number, format: OutputFmt, targetKb: number): number {
  if (mode === "target") return Math.min(origKb, targetKb);
  if (mode === "lossless") {
    const mult = format === "webp" ? 0.62 : format === "png" ? 0.78 : 0.82;
    return Math.round(origKb * mult);
  }
  const fmtFactor = format === "webp" ? 0.14 : format === "jpeg" ? 0.19 : format === "png" ? 0.56 : 0.24;
  const qFactor = 0.55 + (quality / 100) * 1.15;
  return Math.max(48, Math.min(origKb, Math.round(origKb * fmtFactor * qFactor)));
}

export function CompressorGridPage() {
  const copy = useRedesignCopy();
  const [selectedId, setSelectedId] = useState(SAMPLE_IMAGES[0].id);
  const [split, setSplit] = useState(52);
  const [mode, setMode] = useState<CompressMode>("smart");
  const [quality, setQuality] = useState(80);
  const [targetKb, setTargetKb] = useState(500);
  const [format, setFormat] = useState<OutputFmt>("webp");
  const [runState, setRunState] = useState<"idle" | "running" | "done">("idle");
  const [progress, setProgress] = useState(0);

  const active = SAMPLE_IMAGES.find((img) => img.id === selectedId) ?? SAMPLE_IMAGES[0];
  const estKb = estimateSize(active.origKb, mode, quality, format, targetKb);
  const savedPct = Math.max(0, Math.round(((active.origKb - estKb) / active.origKb) * 100));
  const outLabel = format === "original" ? active.ext : format.toUpperCase();

  useEffect(() => {
    if (runState !== "running") return;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          window.clearInterval(id);
          setRunState("done");
          return 100;
        }
        return Math.min(100, prev + 16);
      });
    }, 180);
    return () => window.clearInterval(id);
  }, [runState]);

  const startRun = () => {
    if (runState === "done") {
      setRunState("idle");
      setProgress(0);
      return;
    }
    setProgress(8);
    setRunState("running");
  };

  return (
    <div className="rd-page-inner">
      <header className="rd-page-header">
        <div>
          <h1 className="rd-page-title rd-page-title-serif">{copy.compressor.title}</h1>
          <p className="rd-page-sub">{copy.compressor.subtitle}</p>
        </div>
      </header>

      <BentoGrid>
        {/* Main Interactive Before/After Stage (Col 8, Row 2) */}
        <BentoCard
          colSpan={8}
          rowSpan={2}
          title={active.name}
          subtitle={`${active.dims} · ${active.ext} → ${outLabel}`}
          headerRight={
            <>
              <RdButton size="sm" variant="ghost">
                <PlusIcon size={13} />
                {copy.compressor.addFiles}
              </RdButton>
              <RdButton size="sm" variant="ghost">
                <ArrowRightIcon size={13} />
                {copy.compressor.sendTo}
              </RdButton>
              <RdButton size="sm" variant="subtle" iconOnly aria-label={copy.compressor.remove}>
                <TrashIcon size={14} />
              </RdButton>
            </>
          }
          footer={
            <>
              <span className="rd-dim" style={{ fontSize: 12 }}>
                {copy.compressor.dragHint}
              </span>
              <span className="rd-mono rd-muted" style={{ fontSize: 11.5 }}>
                {split}% / {100 - split}%
              </span>
            </>
          }
        >
          <div className="rd-compare-stage rd-checker" style={{ flex: "1 1 auto", minHeight: 330 }}>
            <div className="rd-compare-layer">
              <img
                src={active.art}
                alt={active.name}
                style={{
                  filter: mode === "smart" && quality < 65 ? "blur(0.6px) contrast(1.03)" : "none",
                }}
              />
            </div>
            <div className="rd-compare-layer" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
              <img src={active.art} alt={active.name} />
            </div>
            <div className="rd-compare-divider" style={{ left: `${split}%` }}>
              <div className="rd-compare-handle">⇄</div>
            </div>
            <span className="rd-compare-pill is-left">
              {copy.compressor.before} · {fmtKb(active.origKb)}
            </span>
            <span className="rd-compare-pill is-right">
              {outLabel} · {fmtKb(estKb)}
            </span>
            <input
              type="range"
              min={8}
              max={92}
              value={split}
              onChange={(e) => setSplit(Number(e.target.value))}
              className="rd-compare-range"
              aria-label={copy.compressor.dragHint}
            />
          </div>
        </BentoCard>

        {/* Savings & Telemetry Card (Col 4) */}
        <BentoCard
          colSpan={4}
          title={copy.compressor.savingsKicker}
          headerRight={<RdBadge tone="sage">−{savedPct}%</RdBadge>}
        >
          <AccordTickBar headline={fmtKb(estKb)} sub={`/ ${fmtKb(active.origKb)}`} percent={savedPct} sage />
          <div className="rd-divider" />
          <div className="rd-row-between" style={{ fontSize: 12 }}>
            <span className="rd-dim">{copy.compressor.specs}</span>
            <span className="rd-mono rd-muted">{active.dims}</span>
          </div>
        </BentoCard>

        {/* Controls Card (Col 4) */}
        <BentoCard colSpan={4} title={copy.compressor.modeTitle}>
          <RdSegmented<CompressMode>
            value={mode}
            onChange={setMode}
            options={[
              { value: "smart", label: copy.compressor.modes.smart },
              { value: "lossless", label: copy.compressor.modes.lossless },
              { value: "target", label: copy.compressor.modes.target },
            ]}
          />

          {mode === "smart" && (
            <div className="rd-col" style={{ gap: 8 }}>
              <RdSlider
                label={copy.compressor.quality}
                value={quality}
                min={20}
                max={100}
                format={(v) => `${v}%`}
                onChange={setQuality}
              />
              <RdPillGroup
                value={String(quality)}
                onChange={(v) => setQuality(Number(v))}
                options={[
                  { value: "60", label: "60%" },
                  { value: "80", label: "80%" },
                  { value: "90", label: "90%" },
                ]}
              />
            </div>
          )}

          {mode === "target" && (
            <div className="rd-col" style={{ gap: 6 }}>
              <span className="rd-slider-label">{copy.compressor.targetSize}</span>
              <RdPillGroup
                value={String(targetKb)}
                onChange={(v) => setTargetKb(Number(v))}
                options={[
                  { value: "200", label: "200 KB" },
                  { value: "500", label: "500 KB" },
                  { value: "1000", label: "1 MB" },
                  { value: "2000", label: "2 MB" },
                ]}
              />
            </div>
          )}

          <div className="rd-col" style={{ gap: 6 }}>
            <span className="rd-slider-label">{copy.compressor.outputFormat}</span>
            <RdPillGroup<OutputFmt>
              value={format}
              onChange={setFormat}
              options={[
                { value: "original", label: copy.compressor.original },
                { value: "webp", label: "WebP" },
                { value: "jpeg", label: "JPEG" },
                { value: "png", label: "PNG" },
              ]}
            />
          </div>
        </BentoCard>

        {/* Batch Filmstrip Queue Card (Col 8) */}
        <BentoCard
          colSpan={8}
          title={copy.compressor.batchTitle}
          headerRight={<span className="rd-nav-count">{SAMPLE_IMAGES.length}</span>}
        >
          <div className="rd-filmstrip">
            {SAMPLE_IMAGES.map((img) => {
              const est = estimateSize(img.origKb, mode, quality, format, targetKb);
              const pct = Math.max(0, Math.round(((img.origKb - est) / img.origKb) * 100));
              return (
                <button
                  key={img.id}
                  type="button"
                  className={`rd-thumb-card${img.id === selectedId ? " is-active" : ""}`}
                  onClick={() => setSelectedId(img.id)}
                >
                  <img src={img.art} alt={img.name} className="rd-thumb-img" />
                  <span className="rd-thumb-name">{img.name}</span>
                  <div className="rd-thumb-meta">
                    <span>{fmtKb(img.origKb)}</span>
                    <span className="rd-sage">−{pct}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </BentoCard>

        {/* Export & Execute Card (Col 4) */}
        <BentoCard colSpan={4} title={copy.compressor.exportTitle}>
          <div className="rd-col" style={{ gap: 6 }}>
            <span className="rd-slider-label">{copy.compressor.folderLabel}</span>
            <RdPathBar path="D:\Media\Exports\WebP" actionLabel={copy.compressor.change} />
          </div>

          {runState !== "idle" && (
            <div className="rd-col" style={{ gap: 6 }}>
              <div className="rd-row-between" style={{ fontSize: 12 }}>
                <span className={runState === "done" ? "rd-sage" : "rd-muted"}>
                  {runState === "done" ? copy.compressor.done : copy.compressor.running}
                </span>
                <span className="rd-mono">{progress}%</span>
              </div>
              <div className="rd-progress-track">
                <div className="rd-progress-fill" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          <div style={{ marginTop: "auto" }}>
            <RdButton
              variant="primary"
              size="lg"
              block
              disabled={runState === "running"}
              onClick={startRun}
            >
              {runState === "done" ? (
                <>
                  <CheckIcon size={15} />
                  {copy.compressor.reset}
                </>
              ) : (
                <>
                  <MinimizeIcon size={15} />
                  {runState === "running"
                    ? copy.compressor.running
                    : copy.compressor.runBatch(SAMPLE_IMAGES.length)}
                  <RdKbd onDark>Ctrl+↵</RdKbd>
                </>
              )}
            </RdButton>
          </div>
        </BentoCard>
      </BentoGrid>
    </div>
  );
}
