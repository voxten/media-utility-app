// Clean, calm 3-row Bento Home page with zero filler telemetry or clutter.

import { useState, type ReactNode } from "react";
import {
  findTool,
  groupLabel,
  RECENT_TOOL_IDS,
  TOOL_GROUPS,
  toolHint,
  toolLabel,
  type GroupId,
  type ToolId,
} from "../catalog";
import { useRedesignCopy } from "../copy";
import {
  ArrowRightIcon,
  DownloadIcon,
  FileTextIcon,
  ImageIcon,
  LayersIcon,
  LinkIcon,
  MicIcon,
  VideoIcon,
} from "../icons";
import { BentoCard, BentoGrid, ProgressRing, RdButton } from "../primitives";

export type DemoPageId = "home" | ToolId;

const GROUP_ICONS: Record<GroupId, ReactNode> = {
  home: <LayersIcon size={15} />,
  download: <DownloadIcon size={15} />,
  video: <VideoIcon size={15} />,
  image: <ImageIcon size={15} />,
  text: <MicIcon size={15} />,
  pdf: <FileTextIcon size={15} />,
  system: <LayersIcon size={15} />,
};

const RECENT_ICON: Partial<Record<ToolId, ReactNode>> = {
  compressor: <ImageIcon size={16} />,
  download: <DownloadIcon size={16} />,
  media_convert: <VideoIcon size={16} />,
  tts: <MicIcon size={16} />,
};

export function BentoHomePage({
  onOpenTool,
  onOpenGroup,
}: {
  onOpenTool?: (id: ToolId) => void;
  onOpenGroup?: (id: GroupId) => void;
}) {
  const copy = useRedesignCopy();
  const isPl = copy.isPl;
  const [quickInput, setQuickInput] = useState("");
  const detectedLink = /^https?:\/\//i.test(quickInput.trim());

  const activeJobs: Array<{
    title: string;
    meta: string;
    stat: string;
    percent: number;
    tone: "ink" | "sage" | "amber";
    target: ToolId;
  }> = [
    {
      title: "studio_render_4k.mov",
      meta: isPl ? "Konwerter wideo" : "Video Converter",
      stat: "64%",
      percent: 64,
      tone: "ink",
      target: "media_convert",
    },
    {
      title: "Keynote 4K",
      meta: isPl ? "Pobieranie wideo" : "Video Downloader",
      stat: "47%",
      percent: 47,
      tone: "amber",
      target: "download",
    },
    {
      title: "portfolio_batch (12)",
      meta: isPl ? "Kompresor obrazów" : "Image Compressor",
      stat: "−81%",
      percent: 100,
      tone: "sage",
      target: "compressor",
    },
  ];

  return (
    <div className="rd-page-inner">
      <header className="rd-page-header">
        <div>
          <h1 className="rd-page-title rd-page-title-serif">{copy.home.title}</h1>
          <p className="rd-page-sub">{copy.home.subtitle}</p>
        </div>
      </header>

      <BentoGrid>
        {/* Row 1: Quick Start (col-8) + Active Jobs (col-4) */}
        <BentoCard colSpan={8} title={copy.home.heroTitle}>
          <div className="rd-quickstart-bar">
            <LinkIcon size={15} className="rd-dim" />
            <input
              className="rd-quickstart-input"
              value={quickInput}
              placeholder={copy.home.heroPlaceholder}
              onChange={(e) => setQuickInput(e.target.value)}
            />
            {detectedLink ? (
              <RdButton variant="primary" size="md" onClick={() => onOpenTool?.("download")}>
                {copy.home.heroOpenLink}
                <ArrowRightIcon size={14} />
              </RdButton>
            ) : (
              <RdButton variant="secondary" size="md" onClick={() => onOpenTool?.("compressor")}>
                {copy.home.heroBrowse}
              </RdButton>
            )}
          </div>
          <span className="rd-dim" style={{ fontSize: 12 }}>
            {detectedLink
              ? copy.home.heroDetected
              : isPl
                ? "Obsługiwane linki: YouTube, X, TikTok, Instagram, Facebook oraz pliki PNG, JPG, MP4, PDF."
                : "Supports YouTube, X, TikTok, Instagram, Facebook links as well as PNG, JPG, MP4, and PDF files."}
          </span>
        </BentoCard>

        <BentoCard colSpan={4} title={isPl ? "W toku" : "Active"}>
          <div className="rd-col" style={{ gap: 4 }}>
            {activeJobs.map((job) => (
              <div
                key={job.title}
                className="rd-run-row"
                role="button"
                tabIndex={0}
                onClick={() => onOpenTool?.(job.target)}
                onKeyDown={(e) => e.key === "Enter" && onOpenTool?.(job.target)}
              >
                <ProgressRing size={20} percent={job.percent} tone={job.tone} />
                <div className="rd-run-meta">
                  <span className="rd-run-title">{job.title}</span>
                  <span className="rd-run-sub">{job.meta}</span>
                </div>
                <span className="rd-run-stat">{job.stat}</span>
              </div>
            ))}
          </div>
        </BentoCard>

        {/* Row 2: 4 Recently Used Tools */}
        {RECENT_TOOL_IDS.map((toolId) => {
          const tool = findTool(toolId);
          if (!tool) return null;
          return (
            <BentoCard
              key={tool.id}
              colSpan={3}
              padding="sm"
              interactive
              onClick={() => onOpenTool?.(tool.id)}
            >
              <div className="rd-icon-badge">{RECENT_ICON[tool.id]}</div>
              <div className="rd-col" style={{ gap: 3 }}>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--rd-ink)" }}>
                  {toolLabel(tool, isPl)}
                </span>
                <span className="rd-dim" style={{ fontSize: 12, lineHeight: 1.38 }}>
                  {toolHint(tool, isPl)}
                </span>
              </div>
            </BentoCard>
          );
        })}

        {/* Row 3: Clean 6-group Category Grid */}
        <BentoCard colSpan={12} title={isPl ? "Kategorie" : "Categories"}>
          <div className="rd-cat-grid">
            {TOOL_GROUPS.map((group) => (
              <button
                key={group.id}
                type="button"
                className="rd-cat-tile"
                onClick={() => {
                  if (onOpenGroup) onOpenGroup(group.id);
                  else if (group.tools[0]) onOpenTool?.(group.tools[0].id);
                }}
              >
                <div className="rd-cat-tile-left">
                  <div className="rd-icon-badge">{GROUP_ICONS[group.id]}</div>
                  <span className="rd-cat-tile-name">{groupLabel(group, isPl)}</span>
                </div>
                <span className="rd-nav-count">{group.tools.length}</span>
              </button>
            ))}
          </div>
        </BentoCard>
      </BentoGrid>
    </div>
  );
}
