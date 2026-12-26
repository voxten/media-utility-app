// Three modern, interactive Video Downloader UI concepts for Storybook evaluation:
//   A — Spotlight & Pill Bar (centered command bar + floating pill dropdowns & toggle chips + bottom dock)
//   B — Media Stage + Side Inspector (calm media canvas + dedicated 296px right inspector + bottom dock)
//   C — Bento Toolbar & Split Tiles (unified URL + horizontal toolbar + 8/4 bento row + bottom save bar)

import { useEffect, useRef, useState } from "react";
import { useRedesignCopy } from "../copy";
import {
  CheckIcon,
  ChevronsUpDownIcon,
  ClipboardIcon,
  ClockIcon,
  DownloadIcon,
  FolderIcon,
  ImageIcon,
  LinkIcon,
  ListIcon,
  RefreshIcon,
  ScissorsIcon,
  SearchIcon,
  SparklesIcon,
  SubtitlesIcon,
} from "../icons";
import { ProgressRing, RdBadge, RdButton, RdKbd, SAMPLE_ART } from "../primitives";
import "./downloaderConcepts.css";

type ViewState = "empty" | "probed" | "queue";
type DlMode = "video" | "audio" | "muxed";
type SubMode = "off" | "site" | "auto";

const TOKENS = ["{title}", "{id}", "{ext}"];
const PLATFORMS = ["YouTube", "X", "TikTok", "Instagram", "Vimeo", "Twitch"];

function useDownloaderDemoState() {
  const [viewState, setViewState] = useState<ViewState>("probed");
  const [url, setUrl] = useState("https://www.youtube.com/watch?v=aqz-KE-bpKQ");
  const [mode, setMode] = useState<DlMode>("video");
  const [quality, setQuality] = useState("2160p");
  const [probedFormat, setProbedFormat] = useState("4k60");
  const [audioCodec, setAudioCodec] = useState("mp3");
  const [parallel, setParallel] = useState("2");
  const [rateLimit, setRateLimit] = useState("0");
  const [embedMeta, setEmbedMeta] = useState(true);
  const [sponsorblock, setSponsorblock] = useState(true);
  const [skipArchived, setSkipArchived] = useState(false);
  const [subtitles, setSubtitles] = useState<SubMode>("off");
  const [clip, setClip] = useState(false);
  const [clipStart, setClipStart] = useState("0:42");
  const [clipEnd, setClipEnd] = useState("3:18");
  const [template, setTemplate] = useState("{title} [{id}].{ext}");
  const [outdir] = useState("D:\\Media\\Downloads");
  const [retrying, setRetrying] = useState(false);

  return {
    viewState,
    setViewState,
    url,
    setUrl,
    mode,
    setMode,
    quality,
    setQuality,
    probedFormat,
    setProbedFormat,
    audioCodec,
    setAudioCodec,
    parallel,
    setParallel,
    rateLimit,
    setRateLimit,
    embedMeta,
    setEmbedMeta,
    sponsorblock,
    setSponsorblock,
    skipArchived,
    setSkipArchived,
    subtitles,
    setSubtitles,
    clip,
    setClip,
    clipStart,
    setClipStart,
    clipEnd,
    setClipEnd,
    template,
    setTemplate,
    outdir,
    retrying,
    setRetrying,
  };
}

type DemoState = ReturnType<typeof useDownloaderDemoState>;

/* ---------- Shared Interactive Controls ---------- */

function DcSelect<T extends string>({
  prefix,
  value,
  options,
  onChange,
  variant = "default",
  align = "left",
}: {
  prefix?: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (next: T) => void;
  variant?: "default" | "quiet" | "surface2";
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const cls = [
    "dc-pill-select",
    variant === "quiet" && "is-quiet",
    variant === "surface2" && "is-surface2",
    open && "is-open",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="dc-dropdown-wrap" ref={wrapRef}>
      <button type="button" className={cls} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="rd-row" style={{ gap: 5, minWidth: 0 }}>
          {prefix && <span className="dc-pill-select-prefix">{prefix}</span>}
          <span className="dc-pill-select-val">{selected?.label}</span>
        </span>
        <ChevronsUpDownIcon size={12} className="dc-pill-select-icon" />
      </button>
      {open && (
        <div className={`dc-menu${align === "right" ? " is-right" : ""}`} role="listbox">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={opt.value === value}
              className={`dc-menu-item${opt.value === value ? " is-selected" : ""}`}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
            >
              <span>{opt.label}</span>
              {opt.value === value && <CheckIcon size={12} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MiniSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`dc-mini-switch${checked ? " is-on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className="dc-mini-switch-thumb" />
    </button>
  );
}

function DcStateSwitcher({
  value,
  onChange,
  isPl,
}: {
  value: ViewState;
  onChange: (next: ViewState) => void;
  isPl: boolean;
}) {
  const items: Array<{ value: ViewState; label: string }> = [
    { value: "empty", label: isPl ? "Pusty" : "Empty" },
    { value: "probed", label: isPl ? "Film 4K" : "4K Video" },
    { value: "queue", label: isPl ? "Kolejka (4)" : "Queue (4)" },
  ];
  return (
    <div className="dc-state-bar" role="tablist" aria-label="Preview state">
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          role="tab"
          aria-selected={value === it.value}
          className={`dc-state-pill${value === it.value ? " is-active" : ""}`}
          onClick={() => onChange(it.value)}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

function useDropdownOptions(isPl: boolean) {
  return {
    mode: [
      { value: "video" as DlMode, label: isPl ? "Wideo" : "Video" },
      { value: "audio" as DlMode, label: isPl ? "Audio" : "Audio" },
      { value: "muxed" as DlMode, label: isPl ? "Gotowe" : "Muxed" },
    ],
    probedFormat: [
      { value: "4k60", label: "2160p60 MP4 · 612 MB" },
      { value: "1080p60", label: "1080p60 MP4 · 198 MB" },
      { value: "720p", label: "720p MP4 · 84 MB" },
      { value: "opus", label: "160 kbps OPUS · 12 MB" },
    ],
    quality: [
      { value: "best", label: isPl ? "Najlepsza" : "Best" },
      { value: "2160p", label: "2160p (4K)" },
      { value: "1440p", label: "1440p" },
      { value: "1080p", label: "1080p" },
      { value: "720p", label: "720p" },
    ],
    audioCodec: [
      { value: "mp3", label: "MP3" },
      { value: "flac", label: "FLAC" },
      { value: "m4a", label: "M4A" },
      { value: "opus", label: "OPUS" },
    ],
    parallel: [
      { value: "1", label: isPl ? "1 plik" : "1 file" },
      { value: "2", label: isPl ? "2 naraz" : "2 at once" },
      { value: "3", label: isPl ? "3 naraz" : "3 at once" },
    ],
    rateLimit: [
      { value: "0", label: isPl ? "Bez limitu" : "Unlimited" },
      { value: "5", label: "5 MB/s" },
      { value: "10", label: "10 MB/s" },
      { value: "20", label: "20 MB/s" },
    ],
    subtitles: [
      { value: "site" as SubMode, label: isPl ? "Ze strony" : "From site" },
      { value: "auto" as SubMode, label: "Whisper AI" },
    ],
  };
}

/* ---------- Shared Stage Views ---------- */

function DcEmptyStage({ isPl, onTrySample }: { isPl: boolean; onTrySample: () => void }) {
  return (
    <div className="dc-empty-stage">
      <div className="dc-empty-icon">
        <DownloadIcon size={20} />
      </div>
      <div className="rd-col" style={{ gap: 4, alignItems: "center" }}>
        <span className="dc-empty-title">
          {isPl ? "Wklej link, aby rozpocząć" : "Paste a link to get started"}
        </span>
        <span className="dc-empty-sub">
          {isPl
            ? "Obsługa pojedynczych filmów, playlist oraz wklejenia wielu linków naraz."
            : "Supports single videos, playlists, and pasting multiple links at once."}
        </span>
      </div>
      <div className="dc-platform-row">
        {PLATFORMS.map((p) => (
          <span key={p} className="dc-platform-pill">
            {p}
          </span>
        ))}
      </div>
      <RdButton variant="ghost" size="sm" onClick={onTrySample}>
        {isPl ? "Pokaż przykładowy film" : "Load sample video"}
      </RdButton>
    </div>
  );
}

function DcMediaPreview({
  isPl,
  stage = false,
  wide = false,
}: {
  isPl: boolean;
  stage?: boolean;
  wide?: boolean;
}) {
  return (
    <div className={`dc-media-hero${stage ? " is-stage" : ""}`}>
      <div className={`dc-thumb-wrap${wide ? " is-wide" : ""}`}>
        <img src={SAMPLE_ART.alpine} alt="Big Buck Bunny" className="dc-thumb-img" />
        <span className="dc-glass-pill is-left">4K 60fps</span>
        <span className="dc-glass-pill">10:34</span>
      </div>
      <div className="dc-media-meta">
        <h2 className="dc-media-title">
          Big Buck Bunny 60fps 4K — Official Blender Foundation
        </h2>
        <div className="dc-media-sub">
          <span>Blender Foundation</span>
          <span className="dc-dot-sep" />
          <span>1.8M {isPl ? "wyświetleń" : "views"}</span>
          <span className="dc-dot-sep" />
          <span>YouTube</span>
        </div>
        <div className="dc-spec-row">
          <span className="dc-spec-pill">3840 × 2160</span>
          <span className="dc-spec-pill">AV1 / Opus</span>
          <span className="dc-spec-pill">~612 MB</span>
        </div>
      </div>
    </div>
  );
}

function DcQueueList({
  isPl,
  retrying,
  onRetry,
}: {
  isPl: boolean;
  retrying: boolean;
  onRetry: () => void;
}) {
  const rows: Array<{
    id: string;
    title: string;
    meta: string;
    stat: string;
    pct: number;
    tone: "ink" | "sage" | "amber" | "coral";
    err?: boolean;
  }> = [
    {
      id: "1",
      title: "Big Buck Bunny 60fps 4K",
      meta: isPl ? "Pobieranie · 18.4 MB/s · ETA 00:18" : "Downloading · 18.4 MB/s · ETA 00:18",
      stat: "47%",
      pct: 47,
      tone: "amber",
    },
    {
      id: "2",
      title: "Blender Open Movie Showcase",
      meta: isPl ? "Oczekuje · 1080p MP4" : "Pending · 1080p MP4",
      stat: "—",
      pct: 0,
      tone: "ink",
    },
    {
      id: "3",
      title: "UI Motion Principles Talk",
      meta: isPl ? "Gotowe · Audio FLAC" : "Done · Audio FLAC",
      stat: "142 MB",
      pct: 100,
      tone: "sage",
    },
    {
      id: "4",
      title: "x.com/studio/status/1938401",
      meta: retrying
        ? isPl ? "Ponawianie…" : "Retrying…"
        : isPl ? "Wymagane cookies dla X" : "X login cookies required",
      stat: retrying ? "18%" : "ERR",
      pct: retrying ? 18 : 100,
      tone: retrying ? "amber" : "coral",
      err: !retrying,
    },
  ];

  return (
    <div className="dc-queue-card">
      <div className="dc-queue-head">
        <span className="dc-queue-kicker">{isPl ? "Kolejka · 4 linki" : "Queue · 4 links"}</span>
        <RdBadge tone="amber">18.4 MB/s</RdBadge>
      </div>
      {rows.map((r) => (
        <div key={r.id} className="dc-queue-row">
          <ProgressRing size={20} percent={r.pct} tone={r.tone} />
          <div className="dc-queue-meta">
            <span className="dc-queue-title">{r.title}</span>
            <span className="dc-queue-sub" style={r.err ? { color: "var(--rd-coral)" } : undefined}>
              {r.meta}
            </span>
          </div>
          {r.err ? (
            <RdButton size="sm" variant="secondary" onClick={onRetry}>
              <RefreshIcon size={12} />
              {isPl ? "Ponów" : "Retry"}
            </RdButton>
          ) : (
            <span className="dc-queue-stat" style={r.tone === "sage" ? { color: "var(--rd-sage)" } : undefined}>
              {r.stat}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function DcSaveDockInner({
  state,
  isPl,
}: {
  state: DemoState;
  isPl: boolean;
}) {
  const cta =
    state.viewState === "queue"
      ? isPl ? "Pobierz wszystkie" : "Download all"
      : isPl ? "Pobierz" : "Download";

  return (
    <div className="dc-dock-inner">
      <div className="dc-dock-field">
        <FolderIcon size={14} className="rd-dim" />
        <span className="dc-dock-path">{state.outdir}</span>
        <RdButton size="sm" variant="ghost">
          {isPl ? "Zmień" : "Change"}
        </RdButton>
      </div>

      <div className="dc-dock-field">
        <input
          className="dc-dock-input"
          value={state.template}
          onChange={(e) => state.setTemplate(e.target.value)}
          aria-label={isPl ? "Wzorzec nazwy" : "Filename template"}
        />
        <div className="dc-token-group">
          {TOKENS.map((tok) => (
            <button
              key={tok}
              type="button"
              className="dc-token"
              onClick={() => state.setTemplate((p) => p + tok)}
            >
              {tok}
            </button>
          ))}
        </div>
      </div>

      <RdButton variant="primary" size="md" style={{ height: 36, padding: "0 18px" }}>
        <DownloadIcon size={14} />
        {cta}
        <RdKbd onDark>Ctrl ↵</RdKbd>
      </RdButton>
    </div>
  );
}

function DcStageView({ state, isPl, stage, wide }: { state: DemoState; isPl: boolean; stage?: boolean; wide?: boolean }) {
  if (state.viewState === "empty") {
    return <DcEmptyStage isPl={isPl} onTrySample={() => state.setViewState("probed")} />;
  }
  if (state.viewState === "queue") {
    return <DcQueueList isPl={isPl} retrying={state.retrying} onRetry={() => state.setRetrying(true)} />;
  }
  return <DcMediaPreview isPl={isPl} stage={stage} wide={wide} />;
}

/* ========================================================================== */
/* Concept A — Spotlight & Pill Bar (Raycast / Linear / Arc style)            */
/* ========================================================================== */

export function SpotlightPillDownloader() {
  const { isPl } = useRedesignCopy();
  const state = useDownloaderDemoState();
  const opts = useDropdownOptions(isPl);

  return (
    <div className="dc-a-root">
      <div className="dc-a-scroll">
        <div className="dc-a-stage">
          <div className="dc-header-row">
            <div>
              <h1 className="dc-title">{isPl ? "Pobieranie wideo" : "Video downloader"}</h1>
              <p className="dc-sub">
                {isPl ? "Pobieraj filmy i audio z YouTube, X i innych serwisów." : "Download videos and audio from YouTube, X and more."}
              </p>
            </div>
            <DcStateSwitcher value={state.viewState} onChange={state.setViewState} isPl={isPl} />
          </div>

          <div className="dc-spotlight-bar">
            <LinkIcon size={16} className="rd-dim" />
            <input
              className="dc-spotlight-input"
              value={state.url}
              placeholder={isPl ? "Wklej link lub listę linków…" : "Paste a link or list of links…"}
              onChange={(e) => state.setUrl(e.target.value)}
            />
            <RdButton
              size="sm"
              variant="subtle"
              onClick={() => state.setUrl("https://www.youtube.com/watch?v=YE7VzlLtp-4")}
            >
              <ClipboardIcon size={13} />
              {isPl ? "Wklej" : "Paste"}
            </RdButton>
            <RdButton
              size="sm"
              variant={state.viewState === "queue" ? "secondary" : "ghost"}
              onClick={() => state.setViewState(state.viewState === "queue" ? "probed" : "queue")}
            >
              <ListIcon size={13} />
              {isPl ? "Kolejka" : "Queue"}
            </RdButton>
            <RdButton
              size="md"
              variant="primary"
              onClick={() => state.setViewState("probed")}
            >
              <SearchIcon size={14} />
              {isPl ? "Sprawdź" : "Check"}
            </RdButton>
          </div>

          <div className="dc-control-strips">
            <div className="dc-strip-row">
              <span className="dc-strip-label">{isPl ? "Jakość" : "Quality"}</span>
              <DcSelect
                prefix={isPl ? "Tryb:" : "Mode:"}
                value={state.mode}
                options={opts.mode}
                onChange={state.setMode}
              />
              {state.viewState === "probed" ? (
                <DcSelect
                  prefix={isPl ? "Format:" : "Format:"}
                  value={state.probedFormat}
                  options={opts.probedFormat}
                  onChange={state.setProbedFormat}
                />
              ) : (
                <DcSelect
                  prefix={isPl ? "Maks:" : "Max:"}
                  value={state.quality}
                  options={opts.quality}
                  onChange={state.setQuality}
                />
              )}
              {state.mode === "audio" && (
                <DcSelect
                  prefix={isPl ? "Kodek:" : "Codec:"}
                  value={state.audioCodec}
                  options={opts.audioCodec}
                  onChange={state.setAudioCodec}
                />
              )}
              <DcSelect
                prefix={isPl ? "Naraz:" : "Parallel:"}
                value={state.parallel}
                options={opts.parallel}
                onChange={state.setParallel}
              />
              <DcSelect
                prefix={isPl ? "Limit:" : "Limit:"}
                value={state.rateLimit}
                options={opts.rateLimit}
                onChange={state.setRateLimit}
              />
            </div>

            <div className="dc-strip-row">
              <span className="dc-strip-label">{isPl ? "Opcje" : "Options"}</span>
              <button
                type="button"
                className={`dc-toggle-chip${state.embedMeta ? " is-on" : ""}`}
                onClick={() => state.setEmbedMeta((v) => !v)}
              >
                <span className="dc-chip-dot" />
                {isPl ? "Metadane" : "Metadata"}
              </button>
              <button
                type="button"
                className={`dc-toggle-chip${state.sponsorblock ? " is-on" : ""}`}
                onClick={() => state.setSponsorblock((v) => !v)}
              >
                <span className="dc-chip-dot" />
                SponsorBlock
              </button>
              <button
                type="button"
                className={`dc-toggle-chip${state.skipArchived ? " is-on" : ""}`}
                onClick={() => state.setSkipArchived((v) => !v)}
              >
                <span className="dc-chip-dot" />
                {isPl ? "Pomiń pobrane" : "Skip archived"}
              </button>
              <button
                type="button"
                className={`dc-toggle-chip${state.subtitles !== "off" ? " is-on" : ""}`}
                onClick={() => state.setSubtitles((v) => (v === "off" ? "site" : "off"))}
              >
                <span className="dc-chip-dot" />
                {isPl ? "Napisy" : "Subtitles"}
              </button>
              {state.subtitles !== "off" && (
                <DcSelect
                  variant="surface2"
                  value={state.subtitles}
                  options={opts.subtitles}
                  onChange={state.setSubtitles}
                />
              )}
              <button
                type="button"
                className={`dc-toggle-chip${state.clip ? " is-on" : ""}`}
                onClick={() => state.setClip((v) => !v)}
              >
                <span className="dc-chip-dot" />
                {isPl ? "Fragment" : "Clip"}
              </button>
            </div>
          </div>

          <DcStageView state={state} isPl={isPl} stage />
        </div>
      </div>

      <footer className="dc-bottom-dock">
        <DcSaveDockInner state={state} isPl={isPl} />
      </footer>
    </div>
  );
}

/* ========================================================================== */
/* Concept B — Media Stage + Right Side Inspector (Screen Studio / NLE style) */
/* ========================================================================== */

export function StageInspectorDownloader() {
  const { isPl } = useRedesignCopy();
  const state = useDownloaderDemoState();
  const opts = useDropdownOptions(isPl);

  return (
    <div className="dc-b-root">
      <div className="dc-b-main">
        <div className="dc-b-scroll">
          <div className="dc-header-row">
            <div>
              <h1 className="dc-title">{isPl ? "Pobieranie wideo" : "Video downloader"}</h1>
              <p className="dc-sub">
                {isPl ? "Wklej link — opcje masz zawsze pod ręką po prawej." : "Paste a link — controls stay pinned on the right."}
              </p>
            </div>
            <DcStateSwitcher value={state.viewState} onChange={state.setViewState} isPl={isPl} />
          </div>

          <div className="dc-spotlight-bar">
            <LinkIcon size={16} className="rd-dim" />
            <input
              className="dc-spotlight-input"
              value={state.url}
              placeholder={isPl ? "Wklej link z YouTube, X, TikTok…" : "Paste a YouTube, X, TikTok link…"}
              onChange={(e) => state.setUrl(e.target.value)}
            />
            <RdButton size="sm" variant="subtle">
              <ClipboardIcon size={13} />
              {isPl ? "Wklej" : "Paste"}
            </RdButton>
            <RdButton size="md" variant="primary" onClick={() => state.setViewState("probed")}>
              <SearchIcon size={14} />
              {isPl ? "Sprawdź" : "Check"}
            </RdButton>
          </div>

          <DcStageView state={state} isPl={isPl} stage wide />
        </div>

        <footer className="dc-bottom-dock" style={{ padding: "11px 22px" }}>
          <DcSaveDockInner state={state} isPl={isPl} />
        </footer>
      </div>

      <aside className="dc-b-inspector" aria-label={isPl ? "Ustawienia pobierania" : "Download inspector"}>
        <div className="dc-insp-sec">
          <div className="dc-insp-kicker">{isPl ? "Jakość i limity" : "Quality & limits"}</div>

          <div className="dc-insp-row">
            <span className="dc-insp-label">{isPl ? "Tryb" : "Mode"}</span>
            <DcSelect
              variant="surface2"
              align="right"
              value={state.mode}
              options={opts.mode}
              onChange={state.setMode}
            />
          </div>

          <div className="dc-insp-row">
            <span className="dc-insp-label">{isPl ? "Jakość" : "Quality"}</span>
            {state.viewState === "probed" ? (
              <DcSelect
                variant="surface2"
                align="right"
                value={state.probedFormat}
                options={opts.probedFormat}
                onChange={state.setProbedFormat}
              />
            ) : (
              <DcSelect
                variant="surface2"
                align="right"
                value={state.quality}
                options={opts.quality}
                onChange={state.setQuality}
              />
            )}
          </div>

          {state.mode === "audio" && (
            <div className="dc-insp-row">
              <span className="dc-insp-label">{isPl ? "Kodek" : "Codec"}</span>
              <DcSelect
                variant="surface2"
                align="right"
                value={state.audioCodec}
                options={opts.audioCodec}
                onChange={state.setAudioCodec}
              />
            </div>
          )}

          <div className="dc-insp-row">
            <span className="dc-insp-label">{isPl ? "Równolegle" : "Parallel"}</span>
            <DcSelect
              variant="surface2"
              align="right"
              value={state.parallel}
              options={opts.parallel}
              onChange={state.setParallel}
            />
          </div>

          <div className="dc-insp-row">
            <span className="dc-insp-label">{isPl ? "Limit" : "Speed limit"}</span>
            <DcSelect
              variant="surface2"
              align="right"
              value={state.rateLimit}
              options={opts.rateLimit}
              onChange={state.setRateLimit}
            />
          </div>
        </div>

        <div className="dc-insp-sec">
          <div className="dc-insp-kicker">{isPl ? "Opcje" : "Options"}</div>

          <div className="dc-insp-row">
            <span className="dc-insp-label">
              <span className="dc-insp-icon"><ImageIcon size={14} /></span>
              {isPl ? "Metadane" : "Metadata"}
            </span>
            <MiniSwitch
              checked={state.embedMeta}
              onChange={state.setEmbedMeta}
              label={isPl ? "Metadane" : "Metadata"}
            />
          </div>

          <div className="dc-insp-row">
            <span className="dc-insp-label">
              <span className="dc-insp-icon"><SparklesIcon size={14} /></span>
              SponsorBlock
            </span>
            <MiniSwitch
              checked={state.sponsorblock}
              onChange={state.setSponsorblock}
              label="SponsorBlock"
            />
          </div>

          <div className="dc-insp-row">
            <span className="dc-insp-label">
              <span className="dc-insp-icon"><ClockIcon size={14} /></span>
              {isPl ? "Pomiń pobrane" : "Skip archived"}
            </span>
            <MiniSwitch
              checked={state.skipArchived}
              onChange={state.setSkipArchived}
              label={isPl ? "Pomiń pobrane" : "Skip archived"}
            />
          </div>

          <div className="dc-insp-row">
            <span className="dc-insp-label">
              <span className="dc-insp-icon"><SubtitlesIcon size={14} /></span>
              {isPl ? "Napisy" : "Subtitles"}
            </span>
            <div className="rd-row" style={{ gap: 6 }}>
              {state.subtitles !== "off" && (
                <DcSelect
                  variant="surface2"
                  align="right"
                  value={state.subtitles}
                  options={opts.subtitles}
                  onChange={state.setSubtitles}
                />
              )}
              <MiniSwitch
                checked={state.subtitles !== "off"}
                onChange={(on) => state.setSubtitles(on ? "site" : "off")}
                label={isPl ? "Napisy" : "Subtitles"}
              />
            </div>
          </div>

          <div className="dc-insp-row">
            <span className="dc-insp-label">
              <span className="dc-insp-icon"><ScissorsIcon size={14} /></span>
              {isPl ? "Fragment" : "Clip range"}
            </span>
            <MiniSwitch
              checked={state.clip}
              onChange={state.setClip}
              label={isPl ? "Fragment" : "Clip range"}
            />
          </div>

          {state.clip && (
            <div className="dc-clip-row">
              <input
                className="dc-clip-input"
                value={state.clipStart}
                onChange={(e) => state.setClipStart(e.target.value)}
                aria-label={isPl ? "Od" : "From"}
              />
              <input
                className="dc-clip-input"
                value={state.clipEnd}
                onChange={(e) => state.setClipEnd(e.target.value)}
                aria-label={isPl ? "Do" : "To"}
              />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

/* ========================================================================== */
/* Concept C — Bento Toolbar & Split Tiles                                    */
/* ========================================================================== */

export function BentoToolbarDownloader() {
  const { isPl } = useRedesignCopy();
  const state = useDownloaderDemoState();
  const opts = useDropdownOptions(isPl);

  return (
    <div className="dc-c-wrap">
      <div className="dc-header-row">
        <div>
          <h1 className="dc-title">{isPl ? "Pobieranie wideo" : "Video downloader"}</h1>
          <p className="dc-sub">
            {isPl ? "Jeden pasek URL z wbudowanymi dropdownami + układ 8/4." : "Unified URL bar with inline dropdown toolbar + 8/4 bento row."}
          </p>
        </div>
        <DcStateSwitcher value={state.viewState} onChange={state.setViewState} isPl={isPl} />
      </div>

      {/* Unified URL + Attached Horizontal Dropdown Toolbar */}
      <div className="dc-c-hero">
        <div className="dc-c-url-row">
          <LinkIcon size={16} className="rd-dim" />
          <input
            className="dc-spotlight-input"
            value={state.url}
            placeholder={isPl ? "Wklej link do filmu lub playlisty…" : "Paste a video or playlist link…"}
            onChange={(e) => state.setUrl(e.target.value)}
          />
          <RdButton size="sm" variant="subtle">
            <ClipboardIcon size={13} />
            {isPl ? "Wklej" : "Paste"}
          </RdButton>
          <RdButton size="md" variant="primary" onClick={() => state.setViewState("probed")}>
            <SearchIcon size={14} />
            {isPl ? "Sprawdź" : "Check"}
          </RdButton>
        </div>

        <div className="dc-c-toolbar">
          <DcSelect
            variant="quiet"
            prefix={isPl ? "Tryb:" : "Mode:"}
            value={state.mode}
            options={opts.mode}
            onChange={state.setMode}
          />
          <span className="dc-c-sep" />
          {state.viewState === "probed" ? (
            <DcSelect
              variant="quiet"
              prefix={isPl ? "Format:" : "Format:"}
              value={state.probedFormat}
              options={opts.probedFormat}
              onChange={state.setProbedFormat}
            />
          ) : (
            <DcSelect
              variant="quiet"
              prefix={isPl ? "Maks:" : "Max:"}
              value={state.quality}
              options={opts.quality}
              onChange={state.setQuality}
            />
          )}
          {state.mode === "audio" && (
            <>
              <span className="dc-c-sep" />
              <DcSelect
                variant="quiet"
                prefix={isPl ? "Kodek:" : "Codec:"}
                value={state.audioCodec}
                options={opts.audioCodec}
                onChange={state.setAudioCodec}
              />
            </>
          )}
          <span className="dc-c-sep" />
          <DcSelect
            variant="quiet"
            prefix={isPl ? "Naraz:" : "Parallel:"}
            value={state.parallel}
            options={opts.parallel}
            onChange={state.setParallel}
          />
          <span className="dc-c-sep" />
          <DcSelect
            variant="quiet"
            prefix={isPl ? "Limit:" : "Limit:"}
            value={state.rateLimit}
            options={opts.rateLimit}
            onChange={state.setRateLimit}
          />
          <div style={{ marginLeft: "auto" }}>
            <RdButton
              size="sm"
              variant={state.viewState === "queue" ? "secondary" : "ghost"}
              onClick={() => state.setViewState(state.viewState === "queue" ? "probed" : "queue")}
            >
              <ListIcon size={13} />
              {isPl ? "Kolejka" : "Queue"}
            </RdButton>
          </div>
        </div>
      </div>

      {/* 8 / 4 Asymmetric Row */}
      <div className="dc-c-grid">
        <DcStageView state={state} isPl={isPl} />

        <div className="dc-c-opts-card">
          <div className="dc-insp-kicker">{isPl ? "Opcje" : "Options"}</div>
          <div className="dc-insp-row">
            <span className="dc-insp-label">
              <span className="dc-insp-icon"><ImageIcon size={14} /></span>
              {isPl ? "Metadane" : "Metadata"}
            </span>
            <MiniSwitch checked={state.embedMeta} onChange={state.setEmbedMeta} label={isPl ? "Metadane" : "Metadata"} />
          </div>
          <div className="dc-insp-row">
            <span className="dc-insp-label">
              <span className="dc-insp-icon"><SparklesIcon size={14} /></span>
              SponsorBlock
            </span>
            <MiniSwitch checked={state.sponsorblock} onChange={state.setSponsorblock} label="SponsorBlock" />
          </div>
          <div className="dc-insp-row">
            <span className="dc-insp-label">
              <span className="dc-insp-icon"><ClockIcon size={14} /></span>
              {isPl ? "Pomiń pobrane" : "Skip archived"}
            </span>
            <MiniSwitch checked={state.skipArchived} onChange={state.setSkipArchived} label={isPl ? "Pomiń pobrane" : "Skip archived"} />
          </div>
          <div className="dc-insp-row">
            <span className="dc-insp-label">
              <span className="dc-insp-icon"><SubtitlesIcon size={14} /></span>
              {isPl ? "Napisy" : "Subtitles"}
            </span>
            <div className="rd-row" style={{ gap: 6 }}>
              {state.subtitles !== "off" && (
                <DcSelect
                  variant="surface2"
                  align="right"
                  value={state.subtitles}
                  options={opts.subtitles}
                  onChange={state.setSubtitles}
                />
              )}
              <MiniSwitch
                checked={state.subtitles !== "off"}
                onChange={(on) => state.setSubtitles(on ? "site" : "off")}
                label={isPl ? "Napisy" : "Subtitles"}
              />
            </div>
          </div>
          <div className="dc-insp-row">
            <span className="dc-insp-label">
              <span className="dc-insp-icon"><ScissorsIcon size={14} /></span>
              {isPl ? "Fragment" : "Clip range"}
            </span>
            <MiniSwitch checked={state.clip} onChange={state.setClip} label={isPl ? "Fragment" : "Clip range"} />
          </div>
          {state.clip && (
            <div className="dc-clip-row">
              <input
                className="dc-clip-input"
                value={state.clipStart}
                onChange={(e) => state.setClipStart(e.target.value)}
                aria-label={isPl ? "Od" : "From"}
              />
              <input
                className="dc-clip-input"
                value={state.clipEnd}
                onChange={(e) => state.setClipEnd(e.target.value)}
                aria-label={isPl ? "Do" : "To"}
              />
            </div>
          )}
        </div>
      </div>

      {/* Full-Width Bottom Save Card */}
      <div className="dc-c-save-card">
        <DcSaveDockInner state={state} isPl={isPl} />
      </div>
    </div>
  );
}
