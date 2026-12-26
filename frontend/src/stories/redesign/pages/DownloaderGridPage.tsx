// Modular Bento Grid Video Downloader with URL hero strip, batch queue, and switch tiles.

import { useState } from "react";
import { useRedesignCopy } from "../copy";
import {
  DownloadIcon,
  LinkIcon,
  RefreshIcon,
  SearchIcon,
} from "../icons";
import {
  BentoCard,
  BentoGrid,
  ProgressRing,
  RdBadge,
  RdButton,
  RdPathBar,
  RdPillGroup,
  RdSwitch,
  SAMPLE_ART,
} from "../primitives";

type QualityPreset = "4k" | "1080" | "flac" | "mp3";

const TOKENS = ["{title}", "{id}", "{ext}"];

export function DownloaderGridPage() {
  const copy = useRedesignCopy();
  const [url, setUrl] = useState("https://www.youtube.com/watch?v=aqz-KE-bpKQ");
  const [preset, setPreset] = useState<QualityPreset>("4k");
  const [embedMeta, setEmbedMeta] = useState(true);
  const [sponsorblock, setSponsorblock] = useState(true);
  const [subtitles, setSubtitles] = useState(false);
  const [clip, setClip] = useState(false);
  const [template, setTemplate] = useState("{title} [{id}].{ext}");
  const [retrying, setRetrying] = useState(false);

  const queueItems: Array<{
    id: string;
    title: string;
    meta: string;
    stat: string;
    percent: number;
    tone: "ink" | "sage" | "amber" | "coral";
    status: "running" | "pending" | "done" | "error";
  }> = [
    {
      id: "q1",
      title: "Big Buck Bunny 60fps 4K",
      meta: `${copy.downloader.runningStatus} · 18.4 MB/s · ETA 00:18`,
      stat: "47%",
      percent: 47,
      tone: "amber",
      status: "running",
    },
    {
      id: "q2",
      title: "Blender Open Movie Showcase",
      meta: `${copy.downloader.pendingStatus} · 1080p MP4`,
      stat: "—",
      percent: 0,
      tone: "ink",
      status: "pending",
    },
    {
      id: "q3",
      title: "UI Motion Principles Talk",
      meta: `${copy.downloader.doneStatus} · Audio FLAC`,
      stat: "142 MB",
      percent: 100,
      tone: "sage",
      status: "done",
    },
    {
      id: "q4",
      title: "x.com/studio/status/1938401",
      meta: retrying ? `${copy.downloader.runningStatus}…` : copy.downloader.errorStatus,
      stat: retrying ? "18%" : "ERR",
      percent: retrying ? 18 : 100,
      tone: retrying ? "amber" : "coral",
      status: retrying ? "running" : "error",
    },
  ];

  return (
    <div className="rd-page-inner">
      <header className="rd-page-header">
        <div>
          <h1 className="rd-page-title rd-page-title-serif">{copy.downloader.title}</h1>
          <p className="rd-page-sub">{copy.downloader.subtitle}</p>
        </div>
      </header>

      <BentoGrid>
        {/* Full-Width URL Hero & Probed Card (Col 12) */}
        <BentoCard
          colSpan={12}
          title={copy.downloader.urlTitle}
        >
          <div className="rd-quickstart-bar">
            <LinkIcon size={15} className="rd-dim" />
            <input
              className="rd-quickstart-input rd-mono"
              style={{ fontSize: 12.5 }}
              value={url}
              placeholder={copy.downloader.urlPlaceholder}
              onChange={(e) => setUrl(e.target.value)}
            />
            <RdButton size="sm" variant="ghost" onClick={() => setUrl("https://www.youtube.com/watch?v=YE7VzlLtp-4")}>
              {copy.downloader.paste}
            </RdButton>
            <RdButton size="md" variant="primary">
              <SearchIcon size={14} />
              {copy.downloader.check}
            </RdButton>
          </div>

          <div
            className="rd-card is-pad-sm"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              background: "var(--rd-surface-inset)",
              boxShadow: "none",
              flexWrap: "wrap",
            }}
          >
            <img
              src={SAMPLE_ART.alpine}
              alt="Probed video thumbnail"
              style={{ width: 152, height: 86, borderRadius: 9, objectFit: "cover", flexShrink: 0 }}
            />
            <div className="rd-col" style={{ flex: "1 1 260px", gap: 6 }}>
              <span style={{ fontWeight: 650, fontSize: 14.5 }}>
                Big Buck Bunny 60fps 4K — Official Blender Foundation
              </span>
              <span className="rd-dim" style={{ fontSize: 12 }}>
                Blender Foundation · 10:34 · 3840 × 2160 · YouTube
              </span>
              <RdPillGroup<QualityPreset>
                value={preset}
                onChange={setPreset}
                options={[
                  { value: "4k", label: "4K 60fps MP4" },
                  { value: "1080", label: "1080p MP4" },
                  { value: "flac", label: "Audio FLAC" },
                  { value: "mp3", label: "Audio MP3" },
                ]}
              />
            </div>
          </div>
        </BentoCard>

        {/* Batch Queue Tile (Col 7) */}
        <BentoCard
          colSpan={7}
          title={copy.downloader.queueTitle}
          headerRight={<RdBadge tone="amber">18.4 MB/s</RdBadge>}
        >
          <div className="rd-col" style={{ gap: 6 }}>
            {queueItems.map((item) => (
              <div
                key={item.id}
                className="rd-run-row"
                style={{
                  border: "1px solid var(--rd-border)",
                  background: "var(--rd-surface-inset)",
                  padding: "10px 12px",
                }}
              >
                <ProgressRing size={22} percent={item.percent} tone={item.tone} />
                <div className="rd-run-meta">
                  <span className="rd-run-title">{item.title}</span>
                  <span className="rd-run-sub">{item.meta}</span>
                </div>
                {item.status === "error" ? (
                  <RdButton size="sm" variant="secondary" onClick={() => setRetrying(true)}>
                    <RefreshIcon size={12} />
                    {copy.downloader.retry}
                  </RdButton>
                ) : (
                  <span className="rd-run-stat">{item.stat}</span>
                )}
              </div>
            ))}
          </div>
        </BentoCard>

        {/* Right modular column of 2 crisp cards (Col 5) */}
        <div className="rd-col-5 rd-col" style={{ gap: "var(--rd-grid-gap)" }}>
          <BentoCard
            colSpan={12}
            title={copy.downloader.optionsTitle}
          >
            <RdSwitch
              checked={embedMeta}
              onChange={setEmbedMeta}
              label={copy.downloader.embedMeta}
              hint={copy.downloader.embedMetaHint}
            />
            <RdSwitch
              checked={sponsorblock}
              onChange={setSponsorblock}
              label={copy.downloader.sponsorblock}
              hint={copy.downloader.sponsorblockHint}
            />
            <RdSwitch
              checked={subtitles}
              onChange={setSubtitles}
              label={copy.downloader.subtitles}
              hint={copy.downloader.subtitlesHint}
            />
            <RdSwitch
              checked={clip}
              onChange={setClip}
              label={copy.downloader.clip}
              hint={copy.downloader.clipHint}
            />
          </BentoCard>

          <BentoCard
            colSpan={12}
            title={copy.downloader.outputTitle}
          >
            <div className="rd-col" style={{ gap: 7 }}>
              <span className="rd-slider-label">{copy.downloader.template}</span>
              <input
                className="rd-input rd-input-mono"
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
              />
              <div className="rd-pills">
                {TOKENS.map((tok) => (
                  <button
                    key={tok}
                    type="button"
                    className="rd-chip rd-mono"
                    style={{ height: 24, padding: "0 8px", fontSize: 11 }}
                    onClick={() => setTemplate((prev) => prev + tok)}
                  >
                    + {tok}
                  </button>
                ))}
              </div>
            </div>
            <RdPathBar path="D:\Media\Downloads" actionLabel={copy.compressor.change} />
            <RdButton variant="primary" size="lg" block>
              <DownloadIcon size={15} />
              {copy.downloader.downloadNow}
            </RdButton>
          </BentoCard>
        </div>
      </BentoGrid>
    </div>
  );
}
