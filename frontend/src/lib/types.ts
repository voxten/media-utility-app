// Shapes shared with the Python backend (backend/bridge/api.py, backend/core/*).

export type ThemePreference = "system" | "light" | "dark";
export type Language = "pl" | "en";
export type Backdrop = "mica" | "micaAlt" | "none";
/** "app" is the app's indigo, "system" the Windows accent, otherwise a colour as #rrggbb. */
export type Accent = "app" | "system" | `#${string}`;

export interface Settings {
  theme: ThemePreference;
  language: Language;
  accent: Accent;
  backdrop: Backdrop;
  animations: boolean;
  outputDir: string;
  cookies: { youtube: string; x: string; instagram: string; facebook: string; tiktok: string };
  cookiesFromBrowser: "" | "firefox" | "chrome" | "edge" | "brave" | "opera" | "vivaldi";
  maxConcurrency: number;
  desktopNotifications: boolean;
  completionSound: boolean;
  customFfmpegPath: string;
  confirmExitOnActiveJobs: boolean;
  /** X hides the window to the notification area; jobs keep running. */
  closeToTray: boolean;
  /** Offer a newly copied video link when the window is activated. */
  clipboardWatch: boolean;
  /** The last link offered, so the same one is not offered twice. */
  clipboardLastLink: string;
  /** Shortcut that opens the copied link from anywhere in Windows; "" when off. */
  globalHotkey: GlobalHotkey;
  /** App version whose release notes the user was last pointed to; empty on a fresh install. */
  lastSeenVersion: string;
  /** Look for newer download engines at start-up, at most once a day. */
  engineUpdateCheck: boolean;
  /** Unix time (seconds) of the last look. */
  engineLastCheck: number;
  /** Write the cover image, title and artist into downloaded files. */
  downloadEmbedMeta: boolean;
  /** Queued links already downloaded once (listed in the download archive) are skipped. */
  downloadSkipArchived: boolean;
  /** Links of a queue downloaded at once (1–3). */
  downloadParallel: DownloadParallel;
  /** MB/s shared by a queue's downloads; 0 is no limit. */
  downloadRateLimit: DownloadRateLimit;
  /** The video converter encodes on the graphics card when one works. */
  videoHardwareEncoding: boolean;
  /** Last output settings used by the GIF tools. */
  gifOutput?: GifOutputOptions;
  /** Last options used by the Transcription tool. */
  transcribe?: TranscribeOptions;
  subtitleLook?: SubtitleLook;
  /** Subtitles saved next to downloads. */
  downloadSubtitles?: SubtitleMode;
  /** Language last picked in Text from image. */
  ocrLanguage?: string;
}

export interface StorageInfo {
  appDataDir: string;
  cacheDir: string;
  modelsDir: string;
  binDir: string;
  cacheBytes: number;
  cacheFiles: number;
  modelsBytes: number;
  modelsFiles: number;
  binBytes: number;
  binFiles: number;
  totalAppDataBytes: number;
  totalAppDataFiles: number;
}

export interface ClearCacheResult {
  freedBytes: number;
  filesDeleted: number;
  errors: string[];
  success: boolean;
}

export interface HardwareInfo {
  cpuName: string;
  cpuThreads: number;
  cpuArchitecture: string;
  gpus: string[];
  cudaAvailable: boolean;
  cudaDeviceName: string;
  cudaVersion: string;
  ramTotalBytes: number;
  ramAvailBytes: number;
  osName: string;
}

export interface AppInfo {
  name: string;
  version: string;
  python: string;
  platform: string;
  mica?: boolean;
  micaSupported?: boolean;
  /** Only from app.ready: the saved global shortcut is owned by another program. */
  hotkeyTaken?: boolean;
}

/** Translated texts for the tray menu and native prompts, which the backend cannot translate. */
export interface ShellLabels {
  open: string;
  quit: string;
  backgroundTitle: string;
  backgroundBody: string;
  quitConfirmTitle: string;
  quitConfirmBody: string;
  clipboard: string;
  clipboardEmpty: string;
}

/** Shortcuts that open the copied link from anywhere in Windows (backend/core/hotkey.py); "" when off. */
export type GlobalHotkey = "" | "ctrl+alt+d" | "ctrl+alt+shift+d" | "ctrl+alt+y" | "ctrl+alt+shift+y";

export const DOWNLOAD_PARALLEL = [1, 2, 3] as const;
export type DownloadParallel = (typeof DOWNLOAD_PARALLEL)[number];
export const DOWNLOAD_RATE_LIMITS = [0, 1, 2, 5, 10, 20] as const;
export type DownloadRateLimit = (typeof DOWNLOAD_RATE_LIMITS)[number];

/** A copied link and the download tool that handles it (backend/core/clipboard.py). */
export interface ClipboardLink {
  url: string;
  target: "download" | "instagram";
  /** False for a link from a site the clipboard watcher does not know: it only fills the field. */
  probe?: boolean;
  /** Every copied video link when there are several; they go to the download queue together. */
  urls?: string[];
}

export interface Dependency {
  id: "ffmpeg" | "mediainfo" | "lama" | string;
  ok: boolean;
  detail: string;
  usedBy: string[];
  required: boolean;
  installable?: boolean;
  sizeEstimate?: string;
}

/** A download engine (yt-dlp, gallery-dl) that can be updated without a new app release. */
export interface EngineInfo {
  id: string;
  /** Version this app instance runs. */
  version: string | null;
  /** Newest version on PyPI at the last check. */
  latest: string | null;
  updateAvailable: boolean;
  /** An update or restore takes effect after a restart. */
  restartRequired: boolean;
  /** The next start uses a downloaded copy instead of the bundled one. */
  downloaded: boolean;
}

export type JobStatus = "running" | "done" | "error" | "cancelled";

export interface JobInfo {
  id: string;
  kind: string;
  title: string;
  status: JobStatus;
  startedAt: number;
  finishedAt: number | null;
  error: string | null;
  percent: number | null;
  message: string | null;
  params: Record<string, unknown>;
  /** What the job works on, sent once known (ctx.describe): thumb, height, ext, length, uploader, site. */
  meta?: JobMeta;
  /** A failed job can be run again with the same settings (api.jobs.retry). */
  retryable?: boolean;
}

export interface JobMeta {
  /** Small data-URL thumbnail shown instead of the tool icon. */
  thumb?: string;
  height?: number;
  ext?: string;
  /** Media length in seconds. */
  length?: number;
  uploader?: string;
  site?: string;
  /** The link a download started from. */
  url?: string;
  /** The links of a download queue; kept in the history only while the queue left no items. */
  urls?: string[];
}

/** One queue item kept in the history: its link, title and outcome. */
export interface HistoryItem {
  index: number;
  url?: string;
  title?: string;
  status?: "done" | "error" | "skipped" | "cancelled";
  error?: string;
  size?: number;
  duration?: number;
}

/** A finished job kept across restarts (backend/core/history.py). */
export interface HistoryEntry {
  id: string;
  kind: string;
  title: string;
  status: Exclude<JobStatus, "running">;
  startedAt: number;
  finishedAt: number | null;
  error: string | null;
  /** Files the job wrote, or its output folder. */
  outputs: string[];
  /** Whether the first output still exists. */
  available: boolean;
  /** Whether the job wrote one file (not a folder) that still exists. */
  singleFile?: boolean;
  /** Numbers from the result the job card summarises (backend/core/history.py STAT_KEYS). */
  stats?: Record<string, unknown>;
  meta?: JobMeta;
  /** Items of a finished queue (backend/core/history.py result_items). */
  items?: HistoryItem[];
  /** The bridge call the job was started with; present when the job can run again (backend/bridge/replay.py). */
  replay?: JobReplay;
}

/** A bridge call as `{ method: "image_editor.start", args: [params] }`. */
export interface JobReplay {
  method: string;
  args: unknown[];
}

export interface LogEntry {
  message: string;
  params: Record<string, unknown>;
  level: "info" | "warning" | "error" | string;
  time: number;
}

// Event payloads (Python → JS)
export interface JobProgressEvent {
  jobId: string;
  percent: number | null;
  message: string | null;
  params: Record<string, unknown>;
  [extra: string]: unknown;
}

export interface BridgeEvents {
  "job:started": JobInfo;
  "job:progress": JobProgressEvent;
  "job:log": LogEntry & { jobId: string };
  "job:partial": { jobId: string; data: unknown };
  "job:meta": { jobId: string; meta: JobMeta };
  "job:done": { jobId: string; result: unknown };
  "job:error": { jobId: string; error: string };
  "job:cancelled": { jobId: string };
  "jobs:history": HistoryEntry;
  "clipboard:link": ClipboardLink;
  "files:dropped": { paths: string[] };
  "app:mica": { active: boolean };
  "engines:update": { engines: EngineInfo[] };
}

export type BridgeEventName = keyof BridgeEvents;

export interface UpscalePreview {
  path: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  dataUrl: string;
}

export interface UpscaleResult {
  resultPath: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  dataUrl: string;
}

export interface UpscaleOptions {
  path: string;
  model: "general" | "anime";
  scale: 2 | 4;
  alphaMode: "smooth" | "ai";
  antiHalo: boolean;
}

export interface RemBgPreview {
  path: string;
  width: number;
  height: number;
  dataUrl: string;
}

export interface RemBgResult {
  resultPath: string;
  width: number;
  height: number;
  dataUrl: string;
  elapsed?: number;
}

export interface RemBgOptions {
  path: string;
  model: "birefnet" | "birefnet-lite" | "isnet" | "u2net";
  antiHalo: boolean;
  choke: number;
  feather: number;
  despeckle: boolean;
  userMask?: string;
}

export interface AudioTrackInfo {
  index: number;
  streamIndex: number;
  codec: string;
  channels: number;
  sampleRate: number;
  bitrate: number;
  title: string;
  language: string;
}

export interface VideoInfo {
  path: string;
  fileName: string;
  size: number;
  format: string;
  duration: number;
  hasVideo: boolean;
  hasAudio: boolean;
  width: number;
  height: number;
  fps: number;
  videoCodec: string;
  /** Stream index of the picture (not a cover image); -1 without video. */
  videoIndex: number;
  hdr: boolean;
  hasCover: boolean;
  audioTracks: AudioTrackInfo[];
  subtitles: { index: number; codec: string }[];
  thumbnail: string;
}

export interface WaveformData {
  points: number[];
  sampleCount: number;
  duration: number;
  startSec: number;
  maxPeak: number;
}

export interface VideoFrame {
  time: number;
  dataUrl: string;
}

export interface SyncPreviewResult {
  previewUrl: string;
  duration: number;
  offsetSec: number;
  startSec: number;
  sizeBytes: number;
}

export interface VideoSyncParams {
  videoPath: string;
  audioPath?: string;
  audioTrackIndex: number;
  offsetSec: number;
  outputPath: string;
  mode: "fast_copy" | "reencode";
}


export type GifFormat = "gif" | "webp" | "apng" | "mp4";

export interface GifOutputOptions {
  format: GifFormat;
  lossy: number;
  colors: number;
  dither: boolean;
  /** Number of plays; 0 loops forever. */
  plays: number;
  quality: number;
  /** 0 keeps the settings as they are; otherwise the result is shrunk until it fits. */
  targetBytes: number;
}

export interface GifFit {
  size: number;
  reached: boolean;
}

export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface VideoToGifParams {
  path: string;
  duration: number;
  start: number;
  end: number;
  fps: number;
  /** 0 keeps the source (or cropped) width. */
  width: number;
  speed: number;
  crop: CropArea | null;
  reverse: boolean;
  output: GifOutputOptions;
}

export interface VideoToGifPreview {
  dataUrl: string;
  size: number;
  previewSeconds: number;
  estimatedSize: number;
}

export type VideoCodec = "h264" | "hevc" | "av1" | "vp9";
export type EncoderDevice = "nvenc" | "qsv" | "amf";

export interface VideoEncoders {
  version: string;
  /** Working hardware encoders, best first. */
  devices: { id: EncoderDevice; codecs: VideoCodec[] }[];
}

export interface MediaConvertParams {
  paths: string[];
  outputDir: string;
  format: string;
  codec: VideoCodec;
  /** Only change the container: the picture is copied, incompatible sound is encoded. */
  copy: boolean;
  quality: string;
  targetMb: number;
  height: number;
  mute: boolean;
  audioKbps: number;
  normalize: boolean;
  start: number;
  end: number;
}

export interface MontageParams {
  clips: Array<{ path: string; start: number; end: number }>;
  outPath: string;
  aspect: string;
  fill: boolean;
  fade: boolean;
  mute: boolean;
  normalize: boolean;
  format: string;
}

export interface MontageResult {
  outPath: string;
  clips: number;
  duration: number;
  width: number;
  height: number;
  bytes: number;
}

export interface MediaConvertResult {
  total: number;
  converted: number;
  failed: number;
  inBytes: number;
  outBytes: number;
  outputDir: string;
  outPath: string | null;
  files: string[];
  /** FFmpeg encoders used ("hevc_nvenc", "libx264", "copy"), in order of first use. */
  encoders: string[];
  subtitlesSkipped: number;
  results: Array<{ file: string; dest: string; inBytes: number; outBytes: number; encoder: string; subtitlesSkipped: number }>;
}

export interface VideoToGifResult {
  outPath: string;
  size: number;
  width: number;
  height: number;
  frames: number;
  duration: number;
  fit: GifFit | null;
}

export type WhisperModelId = "base" | "small" | "turbo";
export type TranscriptFormat = "srt" | "vtt" | "txt";

export interface WhisperModelInfo {
  id: WhisperModelId;
  /** Dependency id passed to `system.install_dependency`. */
  depId: string;
  size: number;
  ready: boolean;
  /** Whether the model can translate speech into English. */
  translate: boolean;
}

/** off, the site's own subtitles, or the site's with Whisper when it has none. */
export type SubtitleMode = "off" | "site" | "auto";

export interface DownloadSubtitles {
  mode: SubtitleMode;
  /** Languages asked from the site, in order of preference. */
  languages: string[];
  model: WhisperModelId;
  /** Spoken language for Whisper; empty detects it. */
  language: string;
}

export interface TranscribeOptions {
  model: WhisperModelId;
  /** ISO 639-1 code; empty detects the language. */
  language: string;
  format: TranscriptFormat;
  translate: boolean;
}

export interface TranscribeParams extends TranscribeOptions {
  path: string;
  outPath: string;
}

export interface TranscriptLine {
  start: number;
  end: number;
  text: string;
}

export interface TranscribeResult {
  outPath: string;
  format: TranscriptFormat;
  language: string;
  duration: number;
  elapsed: number;
  lines: TranscriptLine[];
}

/** How subtitles look when they are drawn into the picture. */
export interface SubtitleLook {
  /** Share of the picture's shorter side. */
  size: number;
  position: "bottom" | "top";
  background: boolean;
}

/** A language Windows can recognize, e.g. { tag: "pl", name: "Polski" }. */
export interface OcrLanguage {
  tag: string;
  name: string;
}

export interface OcrImagesResult {
  text: string;
  count: number;
  charCount: number;
  lines: number;
  language: string;
  elapsed: number;
}

export interface OcrPdfResult {
  text: string;
  charCount: number;
  pageCount: number;
  recognized: number;
  skipped: number;
  language: string;
  /** The copy with a text layer; null when none was asked for or every page already had text. */
  outPath: string | null;
  bytes: number | null;
  elapsed: number;
}

export interface AnimationInfo {
  path: string;
  fileName: string;
  size: number;
  width: number;
  height: number;
  frames: number;
  duration: number;
  plays: number;
  format: string;
  /** Empty for files too large to show inline. */
  dataUrl: string;
  gifsicle: boolean;
}

export interface GifOperations {
  trim?: { start: number; end: number };
  crop?: CropArea;
  rotate?: number;
  flip_h?: boolean;
  flip_v?: boolean;
  resize?: { percent?: number; width?: number; height?: number };
  speed?: number;
  reverse?: boolean;
  boomerang?: boolean;
}

/** One slide of a post, one story, or one post of a profile (then possibly a carousel of `count` files). */
export interface InstagramItem {
  index: number;
  /** Stays the same when the link is listed again, unlike `index`. */
  key: string;
  kind: "image" | "video" | "carousel";
  count: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  thumbnail: string | null;
  /** Checked when the link was opened; a story link checks only that story. */
  selected: boolean;
}

export interface InstagramListing {
  url: string;
  kind: "post" | "stories" | "profile" | "gallery" | "video";
  uploader: string;
  /** "@user" on Instagram and TikTok, the plain name elsewhere; "" when the site gave none. */
  title?: string;
  items: InstagramItem[];
  /** Set when the link holds a video only: the tool that downloads it. */
  redirect?: "download";
}

export interface InstagramResult {
  files: string[];
  /** Item key of each file in `files`. */
  keys: string[];
  failed: number;
  size: number;
  duration: number;
  outdir: string;
}

export interface GifEditorPreview {
  width: number;
  height: number;
  frames: number;
  duration: number;
  size: number;
  fit: GifFit | null;
  dataUrl: string;
}

export interface GifEditorItem extends Omit<GifEditorPreview, "dataUrl"> {
  file: string;
  dest: string;
  originalSize: number;
  savedPercent: number;
}

export interface GifEditorResult {
  total: number;
  processed: number;
  failed: number;
  inBytes: number;
  outBytes: number;
  savedPercent: number;
  outPath: string;
  outputDir: string;
  files: string[];
  results: GifEditorItem[];
}

/** A download queue left unfinished by the last run (app closed or queue cancelled). */
export interface PendingQueue {
  urls: string[];
  options: { outdir: string; mode?: "video" | "audio"; audioCodec?: string; maxHeight?: number };
}
