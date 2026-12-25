// Modular Bento Grid Video & Audio Converter with stream inspector, trim timeline, and live pipeline.

import { useState } from "react";
import { useRedesignCopy } from "../copy";
import { CheckIcon, PlayIcon, PlusIcon, VolumeOffIcon } from "../icons";
import {
  BentoCard,
  BentoGrid,
  RdBadge,
  RdButton,
  RdPathBar,
  RdPillGroup,
  RdSegmented,
  RdSlider,
  RdSwitch,
  SAMPLE_ART,
  SplicePipeline,
} from "../primitives";

type SizeMode = "quality" | "size" | "copy";
type ContainerFmt = "mp4" | "mkv" | "mov" | "webm" | "mp3" | "flac";
type CodecId = "h264" | "h265" | "av1";
type ResId = "orig" | "1080" | "720";

const CLIPS = [
  { id: "c1", name: "studio_render_4k.mov", dims: "3840×2160", fps: "60 fps", codec: "HEVC 10-bit", size: "482 MB", durSec: 158, art: SAMPLE_ART.studio },
  { id: "c2", name: "alpine_drone_take02.mp4", dims: "3840×2160", fps: "30 fps", codec: "H.264", size: "310 MB", durSec: 94, art: SAMPLE_ART.alpine },
];

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ds = Math.floor((sec % 1) * 100);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ds).padStart(2, "0")}`;
}

export function VideoConverterGridPage() {
  const copy = useRedesignCopy();
  const [clipId, setClipId] = useState(CLIPS[0].id);
  const [sizeMode, setSizeMode] = useState<SizeMode>("quality");
  const [container, setContainer] = useState<ContainerFmt>("mp4");
  const [codec, setCodec] = useState<CodecId>("h265");
  const [res, setRes] = useState<ResId>("1080");
  const [quality, setQuality] = useState(22);
  const [trimIn, setTrimIn] = useState(12);
  const [trimOut, setTrimOut] = useState(126);
  const [mute, setMute] = useState(false);
  const [normalize, setNormalize] = useState(true);
  const [done, setDone] = useState(false);

  const clip = CLIPS.find((c) => c.id === clipId) ?? CLIPS[0];
  const safeOut = Math.min(clip.durSec, Math.max(trimIn + 4, trimOut));
  const safeIn = Math.min(trimIn, safeOut - 4);
  const isAudio = container === "mp3" || container === "flac";
  const inPct = (safeIn / clip.durSec) * 100;
  const outPct = (safeOut / clip.durSec) * 100;

  const pipelineSteps = [
    { label: `${clip.name.split(".").pop()?.toUpperCase()} ${clip.dims === "3840×2160" ? "4K" : "HD"}` },
    {
      label: isAudio
        ? "Audio extract"
        : sizeMode === "copy"
          ? "Stream copy"
          : `NVENC ${codec.toUpperCase()}`,
      accent: sizeMode !== "copy",
    },
    ...(mute && !isAudio ? [{ label: "Muted" }] : normalize ? [{ label: "LUFS" }] : []),
    { label: `${container.toUpperCase()}${isAudio ? "" : res === "orig" ? " 4K" : ` ${res}p`}` },
  ];

  return (
    <div className="rd-page-inner">
      <header className="rd-page-header">
        <div>
          <h1 className="rd-page-title rd-page-title-serif">{copy.converter.title}</h1>
          <p className="rd-page-sub">{copy.converter.subtitle}</p>
        </div>
      </header>

      <BentoGrid>
        {/* Source Clips & Inspector (Col 7) */}
        <BentoCard
          colSpan={7}
          title={copy.converter.sourceTitle}
          headerRight={
            <RdButton size="sm" variant="ghost">
              <PlusIcon size={13} />
              {copy.converter.addFiles}
            </RdButton>
          }
        >
          <div className="rd-col" style={{ gap: 8 }}>
            {CLIPS.map((c) => {
              const selected = c.id === clipId;
              return (
                <button
                  key={c.id}
                  type="button"
                  className="rd-card is-pad-sm"
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    cursor: "pointer",
                    textAlign: "left",
                    boxShadow: "none",
                    borderColor: selected ? "var(--rd-cta-bg)" : "var(--rd-border)",
                    background: selected ? "var(--rd-surface-2)" : "var(--rd-surface-inset)",
                  }}
                  onClick={() => {
                    setClipId(c.id);
                    setTrimIn(Math.round(c.durSec * 0.08));
                    setTrimOut(Math.round(c.durSec * 0.82));
                    setDone(false);
                  }}
                >
                  <img
                    src={c.art}
                    alt={c.name}
                    style={{ width: 96, height: 58, borderRadius: 7, objectFit: "cover", flexShrink: 0 }}
                  />
                  <div className="rd-col" style={{ flex: "1 1 0", gap: 6 }}>
                    <div className="rd-row-between">
                      <span className="rd-truncate" style={{ fontWeight: 650, fontSize: 13 }}>
                        {c.name}
                      </span>
                      <span className="rd-mono rd-dim" style={{ fontSize: 11.5 }}>
                        {c.size}
                      </span>
                    </div>
                    <div className="rd-row-wrap" style={{ gap: 5 }}>
                      <RdBadge>{c.dims}</RdBadge>
                      <RdBadge>{c.fps}</RdBadge>
                      <RdBadge>{c.codec}</RdBadge>
                      <RdBadge tone="accent">{fmtTime(c.durSec)}</RdBadge>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </BentoCard>

        {/* Codec & Hardware Matrix (Col 5) */}
        <BentoCard
          colSpan={5}
          title={copy.converter.codecTitle}
          headerRight={<RdBadge tone="sage">NVENC</RdBadge>}
        >
          <RdSegmented<SizeMode>
            value={sizeMode}
            onChange={(next) => {
              setSizeMode(next);
              setDone(false);
            }}
            options={[
              { value: "quality", label: copy.converter.modes.quality },
              { value: "size", label: copy.converter.modes.size },
              { value: "copy", label: copy.converter.modes.copy },
            ]}
          />

          <div className="rd-col" style={{ gap: 6 }}>
            <span className="rd-slider-label">{copy.converter.container}</span>
            <RdPillGroup<ContainerFmt>
              value={container}
              onChange={(v) => {
                setContainer(v);
                setDone(false);
              }}
              options={[
                { value: "mp4", label: "MP4" },
                { value: "mkv", label: "MKV" },
                { value: "mov", label: "MOV" },
                { value: "webm", label: "WEBM" },
                { value: "mp3", label: "MP3" },
                { value: "flac", label: "FLAC" },
              ]}
            />
          </div>

          {!isAudio && sizeMode !== "copy" && (
            <>
              <div className="rd-col" style={{ gap: 6 }}>
                <span className="rd-slider-label">{copy.converter.codec}</span>
                <RdPillGroup<CodecId>
                  value={codec}
                  onChange={setCodec}
                  options={[
                    { value: "h264", label: "H.264" },
                    { value: "h265", label: "H.265 / HEVC" },
                    { value: "av1", label: "AV1 NVENC" },
                  ]}
                />
              </div>
              <div className="rd-col" style={{ gap: 6 }}>
                <span className="rd-slider-label">{copy.converter.resolution}</span>
                <RdPillGroup<ResId>
                  value={res}
                  onChange={setRes}
                  options={[
                    { value: "orig", label: copy.converter.keepRes },
                    { value: "1080", label: "1080p" },
                    { value: "720", label: "720p" },
                  ]}
                />
              </div>
              <RdSlider
                label="CRF"
                value={quality}
                min={14}
                max={34}
                format={(v) => `CRF ${v}`}
                onChange={setQuality}
              />
            </>
          )}
        </BentoCard>

        {/* Trim Timeline Card (Col 7) */}
        <BentoCard
          colSpan={7}
          title={copy.converter.trimTitle}
          headerRight={
            <RdButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setTrimIn(0);
                setTrimOut(clip.durSec);
              }}
            >
              {copy.converter.wholeFile}
            </RdButton>
          }
        >
          <div className="rd-trim-track">
            {Array.from({ length: 8 }).map((_, i) => (
              <img key={i} src={clip.art} alt="" className="rd-trim-frame" />
            ))}
            <div className="rd-trim-shade" style={{ left: 0, width: `${inPct}%` }} />
            <div className="rd-trim-shade" style={{ left: `${outPct}%`, right: 0 }} />
            <div className="rd-trim-window" style={{ left: `${inPct}%`, width: `${outPct - inPct}%` }} />
          </div>

          <div className="rd-row-wrap" style={{ gap: 16 }}>
            <div style={{ flex: "1 1 180px" }}>
              <RdSlider
                label={copy.converter.inPoint}
                value={safeIn}
                min={0}
                max={Math.max(1, safeOut - 4)}
                format={fmtTime}
                onChange={setTrimIn}
              />
            </div>
            <div style={{ flex: "1 1 180px" }}>
              <RdSlider
                label={copy.converter.outPoint}
                value={safeOut}
                min={Math.min(clip.durSec, safeIn + 4)}
                max={clip.durSec}
                format={fmtTime}
                onChange={setTrimOut}
              />
            </div>
          </div>

          <div className="rd-row-between" style={{ fontSize: 12 }}>
            <span className="rd-dim">{copy.converter.duration}</span>
            <RdBadge tone="amber">{fmtTime(safeOut - safeIn)}</RdBadge>
          </div>
        </BentoCard>

        {/* Pipeline & Output Card (Col 5) */}
        <BentoCard colSpan={5} title={copy.converter.pipelineTitle}>
          <SplicePipeline steps={pipelineSteps} />
          <div className="rd-divider" />
          {!isAudio && (
            <RdSwitch
              checked={mute}
              onChange={setMute}
              label={copy.converter.mute}
              hint={copy.converter.muteHint}
            />
          )}
          {!mute && (
            <RdSwitch
              checked={normalize}
              onChange={setNormalize}
              label={copy.converter.normalize}
              hint={copy.converter.normalizeHint}
            />
          )}
          <RdPathBar path="D:\Media\Converted" actionLabel={copy.compressor.change} />
          <div style={{ marginTop: "auto" }}>
            <RdButton variant="primary" size="lg" block onClick={() => setDone((d) => !d)}>
              {done ? (
                <>
                  <CheckIcon size={15} />
                  {copy.converter.done}
                </>
              ) : (
                <>
                  {mute ? <VolumeOffIcon size={14} /> : <PlayIcon size={13} />}
                  {copy.converter.runBtn}
                </>
              )}
            </RdButton>
          </div>
        </BentoCard>
      </BentoGrid>
    </div>
  );
}
