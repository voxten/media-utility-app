// In-browser stand-in for the Python backend, used when the UI runs outside pywebview
// (e.g. `npm run dev` opened in a normal browser). Data is fake; jobs are simulated.

import { MOCK_FILM } from "./mockFilm";
import type { EngineInfo, HistoryEntry, JobReplay, Settings } from "./types";

type Emit = (event: string, payload: unknown) => void;

const SETTINGS_KEY = "mock-settings";
const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  language: "pl",
  accent: "app",
  backdrop: "none",
  animations: true,
  outputDir: "C:\\Users\\demo\\Downloads",
  cookies: { youtube: "", x: "", instagram: "", facebook: "", tiktok: "" },
  cookiesFromBrowser: "",
  maxConcurrency: 4,
  desktopNotifications: true,
  completionSound: true,
  customFfmpegPath: "",
  confirmExitOnActiveJobs: true,
  closeToTray: true,
  clipboardWatch: false,
  clipboardLastLink: "",
  globalHotkey: "",
  lastSeenVersion: "",
  engineUpdateCheck: true,
  downloadEmbedMeta: true,
  downloadSkipArchived: false,
  downloadParallel: 1,
  downloadRateLimit: 0,
  videoHardwareEncoding: true,
  engineLastCheck: 0,
};

/** Lets the browser mock show what happens when another program owns the chosen shortcut. */
const MOCK_TAKEN_HOTKEY = "ctrl+alt+shift+y";

const MOCK_ENGINES: EngineInfo[] = [
  { id: "yt-dlp", version: "2026.8.19", latest: "2026.10.26", updateAvailable: true, restartRequired: false, downloaded: false },
  { id: "gallery-dl", version: "1.32.19", latest: "1.32.19", updateAvailable: false, restartRequired: false, downloaded: false },
];

const HOUR = 3600;
const mockHistory = (now: number): HistoryEntry[] => [
  {
    id: "hist7", kind: "pdf.merge", title: "Umowa.pdf", status: "done", startedAt: now - 12 * 60 - 4, finishedAt: now - 12 * 60,
    error: null, outputs: ["C:\\Users\\demo\\Documents\\Umowa z za\u0142\u0105cznikami.pdf"], available: true, singleFile: true,
    stats: { pageCount: 14, bytes: 2_600_000 },
  },
  {
    id: "hist6", kind: "image_editor", title: 'common.filesTitle|{"count":3}', status: "done",
    startedAt: now - 48 * 60 - 6, finishedAt: now - 48 * 60, error: null,
    outputs: [1, 2, 3].map((n) => `C:\\Users\\demo\\Pictures\\Tatry\\IMG_204${n}.jpg`), available: true, singleFile: false,
    stats: { processed: 3, fileCount: 3 },
  },
  {
    id: "hist1", kind: "converter", title: "WEBP", status: "done", startedAt: now - 2 * HOUR - 40, finishedAt: now - 2 * HOUR,
    error: null, outputs: ["C:\\Users\\demo\\Pictures\\converted\\holiday.webp"], available: true, singleFile: true,
    replay: {
      method: "image_editor.start",
      args: [{ files: ["C:\\Users\\demo\\Pictures\\holiday.png"], outputDir: "C:\\Users\\demo\\Pictures\\converted", format: "webp", mode: "quality", pngMode: "lossless", quality: 65 }],
    },
  },
  {
    id: "hist2", kind: "download", title: "Big Buck Bunny", status: "done", startedAt: now - 26 * HOUR - 95, finishedAt: now - 26 * HOUR,
    error: null, outputs: ["C:\\Users\\demo\\Downloads\\Big Buck Bunny.mp4"], available: false,
    meta: { url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ" },
  },
  {
    id: "hist4", kind: "download.batch", title: 'download.batchTitle|{"count":3}', status: "done",
    startedAt: now - 27 * HOUR - 300, finishedAt: now - 27 * HOUR, error: null,
    outputs: ["C:\\Users\\demo\\Downloads\\Sintel.mp4", "C:\\Users\\demo\\Downloads\\Tears of Steel.mp4"], available: true,
    stats: { succeeded: 2, failed: 1, total: 3 },
    items: [
      { index: 0, url: "https://www.youtube.com/watch?v=eRsGyueVLvQ", title: "Sintel", status: "done", size: 182_000_000 },
      { index: 1, url: "https://www.youtube.com/watch?v=R6MlUcmOul8", title: "Tears of Steel", status: "done", size: 240_000_000 },
      { index: 2, url: "https://x.com/demo/status/1", status: "error", error: "Video unavailable" },
    ],
    replay: {
      method: "download.batch",
      args: [{ urls: ["https://www.youtube.com/watch?v=eRsGyueVLvQ", "https://www.youtube.com/watch?v=R6MlUcmOul8", "https://x.com/demo/status/1"], outdir: "C:\\Users\\demo\\Downloads", mode: "video", maxHeight: 0 }],
    },
  },
  {
    id: "hist5", kind: "download.batch", title: 'download.batchTitle|{"count":2}', status: "cancelled",
    startedAt: now - 28 * HOUR - 60, finishedAt: now - 28 * HOUR, error: null, outputs: [], available: false,
    meta: { urls: ["https://www.youtube.com/watch?v=demo1", "https://www.youtube.com/watch?v=demo2"] },
  },
  {
    id: "hist3", kind: "compressor", title: "", status: "error", startedAt: now - 50 * HOUR - 5, finishedAt: now - 50 * HOUR,
    error: "cannot identify image file", outputs: [], available: false,
    replay: {
      method: "image_editor.start",
      args: [{ files: ["C:\\Users\\demo\\Pictures\\scan.png"], outputDir: "C:\\Users\\demo\\Pictures", format: "webp", mode: "quality", pngMode: "lossless", quality: 70 }],
    },
  },
];

/** Bridge calls the mock saves with a job, as the backend does (backend/bridge/replay.py INPUTS). */
const REPLAYABLE = new Set([
  "image_editor.start", "media_convert.start", "pdf.merge", "pdf.compress",
  "pdf.split", "pdf.pdf_to_images", "pdf.images_to_pdf", "pdf.extract_text", "tts.synthesize", "video_to_gif.start",
  "gif_editor.start", "video_sync.start", "transcribe.start", "upscale.start", "rembg.remove", "download.start",
  "download.batch", "instagram.start", "ocr.images", "ocr.pdf",
]);

/** History entry for a finished mock job, using the same result shapes as the backend. */
function historyEntry(job: { id: string; kind: string; title: string; startedAt: number }, result: unknown, replay?: JobReplay): HistoryEntry {
  const r = (result ?? {}) as Record<string, unknown>;
  const files = Array.isArray(r.files) ? r.files.filter((f): f is string => typeof f === "string") : [];
  const single = [r.outPath, r.path].filter((p): p is string => typeof p === "string" && p !== "");
  const outputs = single.length || files.length ? [...single, ...files] : [r.outputDir, r.outdir].filter((p): p is string => typeof p === "string");
  return {
    id: job.id, kind: job.kind, title: job.title, status: "done", startedAt: job.startedAt, finishedAt: Date.now() / 1000,
    error: null, outputs, available: outputs.length > 0, singleFile: single.length + files.length === 1,
    ...(replay ? { replay } : {}),
  };
}

function loadSettings(): Settings {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored) return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
  } catch {
    /* storage may be unavailable */
  }
  return { ...DEFAULT_SETTINGS };
}

function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
}

function fakePageThumb(fileIndex: number, page: number): string {
  const hue = (fileIndex * 67 + 200) % 360;
  const lines = Array.from({ length: 9 }, (_, i) => `<rect x="14" y="${40 + i * 9}" width="${60 + ((i * 13 + page * 7) % 30)}" height="4" rx="2" fill="#ccc"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="170"><rect width="120" height="170" fill="#fff"/><rect x="14" y="14" width="70" height="12" rx="3" fill="hsl(${hue},60%,55%)"/>${lines}<text x="106" y="160" font-size="10" text-anchor="end" fill="#999">${page + 1}</text></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

function fakePhoto(seed: number): string {
  const skies = ["#7fb3e6", "#f0a35e", "#9ad0c2"];
  const grounds = ["#4f7a3a", "#a0522d", "#2e6f8e"];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="${skies[seed % 3]}"/><circle cx="${240 - seed * 40}" cy="60" r="26" fill="#fff6c8"/><path d="M0 150 L80 90 L150 140 L230 80 L320 140 L320 200 L0 200Z" fill="${grounds[seed % 3]}"/></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

/** Size of the 1920×1080 sample photo after the given edits. */
function mockSize(ops: unknown): { width: number; height: number } {
  const o = (ops ?? {}) as { crop?: { width: number; height: number }; rotate?: number; resize?: { percent?: number; width?: number; height?: number } };
  let [width, height] = [o.crop?.width ?? 1920, o.crop?.height ?? 1080];
  if ((o.rotate ?? 0) % 180 !== 0) [width, height] = [height, width];
  if (!o.resize) return { width, height };
  const scale = (o.resize.percent ?? 100) / 100;
  return { width: Math.round(o.resize.width ?? width * scale), height: Math.round(o.resize.height ?? height * scale) };
}

/** The 1920×1080 sample photo after the given edits. */
function mockPicture(seed: number, ops?: unknown): string {
  const o = (ops ?? {}) as { crop?: { x: number; y: number; width: number; height: number }; rotate?: number; flip_h?: boolean; flip_v?: boolean };
  const { x, y, width: w, height: h } = o.crop ?? { x: 0, y: 0, width: 1920, height: 1080 };
  const angle = o.rotate ?? 0;
  const [tw, th] = angle % 180 ? [h, w] : [w, h];
  const turn: Record<number, string> = { 90: `translate(${h} 0) rotate(90)`, 180: `translate(${w} ${h}) rotate(180)`, 270: `translate(0 ${w}) rotate(270)` };
  const flip = `${o.flip_h ? `translate(${tw} 0) scale(-1 1)` : ""} ${o.flip_v ? `translate(0 ${th}) scale(1 -1)` : ""}`;
  const size = mockSize(ops);
  const sky = ["#8fb8dc", "#e8b27a", "#a9cfc6"][seed % 3];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${tw} ${th}" preserveAspectRatio="none"><g transform="${flip} ${turn[angle] ?? ""} translate(${-x} ${-y})"><rect width="1920" height="1080" fill="${sky}"/><circle cx="1480" cy="250" r="95" fill="#fbf1cf"/><path d="M0 700 L420 330 L760 640 L1120 260 L1560 660 L1920 440 V1080 H0Z" fill="#5d7f8f"/><path d="M0 820 L520 640 L1100 830 L1920 660 V1080 H0Z" fill="#41683f"/><path d="M300 870 V720 L400 630 L500 720 V870Z" fill="#c8553d"/><path d="M370 870 V790 H430 V870Z" fill="#5a2a20"/></g></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

/** A picture with transparent surroundings. */
function mockCutout(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><path d="M130 600 V330 L400 110 L670 330 V600Z" fill="#c8553d"/><path d="M340 600 V420 H460 V600Z" fill="#5a2a20"/></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

function mockImageFile(path: string, params: Record<string, unknown>, ops: unknown) {
  const { width, height } = mockSize(ops);
  const inBytes = 2_400_000;
  const png = params.format === "png" || (params.format === "original" && /\.png$/i.test(path));
  const mode = png ? params.pngMode : params.mode;
  const share = mode === "lossless" ? 0.92 : mode === "colors" ? 0.34 : 0.03 + (Number(params.quality) / 100) ** 2 * 0.3;
  const full = Math.round(inBytes * share * ((width * height) / (1920 * 1080)));
  const outBytes = mode === "target" ? Math.min(full, Number(params.targetKb) * 1000) : full;
  return { width, height, inBytes, outBytes, savedPercent: Math.round((1 - outBytes / inBytes) * 1000) / 10 };
}

export function createMockBackend(emit: Emit) {
  let settings = loadSettings();
  const running = new Map<string, number>();
  let counter = 0;
  let engines = MOCK_ENGINES;
  let history = mockHistory(Date.now() / 1000);
  let mockPendingQueue = ["https://youtube.com/watch?v=left1", "https://youtube.com/watch?v=left2", "https://youtube.com/watch?v=left3"];
  let mockArchiveCount = 42;
  const retriedQueues = new Set<string>();
  const NOT_RETRYABLE = ["download.probe", "instagram.probe", "pdf.inspect", "duplicates.trash"];
  const NOT_IN_HISTORY = [...NOT_RETRYABLE, "download.engines"];

  /** The bridge call being handled, saved with the job it starts. */
  let currentCall: JobReplay | undefined;

  const simulateJob = (kind: string, title: string, result: unknown, durationMs = 2500): Promise<string> => {
    const jobId = `mock${++counter}`;
    const replay = currentCall && REPLAYABLE.has(currentCall.method) ? currentCall : undefined;
    const started = Date.now();
    emit("job:started", {
      id: jobId, kind, title, status: "running", startedAt: started / 1000,
      finishedAt: null, error: null, percent: 0, message: null, params: {}, retryable: !NOT_RETRYABLE.includes(kind),
    });
    const timer = window.setInterval(() => {
      const percent = Math.min(100, ((Date.now() - started) / durationMs) * 100);
      emit("job:progress", { jobId, percent, message: "common.status.working", params: {} });
      if (percent >= 100) {
        window.clearInterval(timer);
        running.delete(jobId);
        emit("job:done", { jobId, result });
        if (!NOT_IN_HISTORY.includes(kind)) {
          const entry = historyEntry({ id: jobId, kind, title, startedAt: started / 1000 }, result, replay);
          history = [entry, ...history];
          emit("jobs:history", entry);
        }
      }
    }, 150);
    running.set(jobId, timer);
    return Promise.resolve(jobId);
  };

  const ok = <T>(value: T) => Promise.resolve(value);

  interface MockQueueItem {
    index: number;
    url: string;
    title: string;
    status: "pending" | "running" | "done" | "error" | "cancelled";
    percent: number;
    size?: number;
    total?: number;
    thumbnail?: string;
    uploader?: string;
    length?: number;
    height?: number | null;
    ext?: string;
    site?: string;
  }
  interface MockQueue {
    items: MockQueueItem[];
    order: number[];
    outdir: string;
    closed: boolean;
  }
  const mockQueues = new Map<string, MockQueue>();
  const MOCK_ITEM_SPEED = 2_600_000;

  const reportBatch = (jobId: string, queue: MockQueue) => {
    const runningItems = queue.order.map((index) => queue.items[index]).filter((item) => item.status === "running");
    const finished = queue.items.filter((item) => item.status !== "pending" && item.status !== "running").length;
    const percent = (finished * 100 + runningItems.reduce((acc, item) => acc + item.percent, 0)) / Math.max(1, queue.items.length);
    emit("job:progress", {
      jobId,
      percent,
      message: runningItems.length > 1 ? "download.status.downloadingMany" : "download.status.downloading",
      params: runningItems.length > 1 ? { count: runningItems.length } : {},
      running: runningItems.map((item) => {
        const total = item.total ?? 24_500_000;
        const downloaded = Math.round((item.percent / 100) * total);
        const eta = Math.max(1, Math.round((total - downloaded) / MOCK_ITEM_SPEED));
        return { index: item.index, percent: item.percent, speed: MOCK_ITEM_SPEED, downloaded, total, eta };
      }),
      order: [...queue.order],
      speed: runningItems.length ? runningItems.length * MOCK_ITEM_SPEED : undefined,
    });
  };

  /** A queue of links downloaded `downloadParallel` at a time; links containing "fail" fail. */
  const simulateBatch = (urls: string[], outdir: string, mode = "video", maxHeight = 0, audioCodec = "mp3"): string => {
    const jobId = `mock${++counter}`;
    const queue: MockQueue = {
      items: urls.map((url, index) => {
        const isAudio = mode === "audio";
        const height = isAudio ? null : (maxHeight || (index === 0 ? 2160 : 1080));
        return {
          index,
          url,
          title: `Jak działa Media Studio #${index + 1}`,
          status: "pending",
          percent: 0,
          total: 24_500_000 + index * 5_000_000,
          thumbnail: fakePhoto(index),
          uploader: url.includes("x.com") ? "@studio" : "Demo Channel",
          length: 420 + index * 115,
          height,
          ext: isAudio ? audioCodec : "mp4",
          site: url.includes("x.com") ? "X" : "YouTube",
        };
      }),
      order: urls.map((_, index) => index),
      outdir,
      closed: false,
    };
    mockQueues.set(jobId, queue);
    emit("job:started", {
      id: jobId,
      kind: "download.batch",
      title: `download.batchTitle|{"count":${urls.length}}`,
      status: "running",
      startedAt: Date.now() / 1000,
      finishedAt: null,
      error: null,
      percent: 0,
      message: null,
      params: {},
    });
    const itemPayload = (item: MockQueueItem, extra: Record<string, unknown> = {}) => ({
      index: item.index,
      url: item.url,
      title: item.title,
      status: item.status,
      thumbnail: item.thumbnail,
      uploader: item.uploader,
      length: item.length,
      height: item.height,
      ext: item.ext,
      site: item.site,
      ...extra,
    });
    queue.items.forEach((item) => emit("job:partial", { jobId, data: itemPayload(item) }));
    const timer = window.setInterval(() => {
      for (const item of queue.items) {
        if (item.status !== "running") continue;
        item.percent = Math.min(100, item.percent + 4 + (item.index % 3) * 2);
        if (item.percent < 100) continue;
        const failed = item.url.includes("fail");
        item.status = failed ? "error" : "done";
        item.size = failed ? undefined : item.total;
        emit("job:partial", {
          jobId,
          data: failed
            ? itemPayload(item, { title: item.url, error: "Video unavailable" })
            : itemPayload(item, { size: item.size, duration: 2.5 }),
        });
      }
      let busy = queue.items.filter((item) => item.status === "running").length;
      for (const index of queue.order) {
        const item = queue.items[index];
        if (busy >= settings.downloadParallel) break;
        if (item.status !== "pending") continue;
        item.status = "running";
        busy += 1;
        emit("job:partial", { jobId, data: itemPayload(item) });
      }
      reportBatch(jobId, queue);
      if (busy > 0 || queue.items.some((item) => item.status === "pending")) return;
      window.clearInterval(timer);
      running.delete(jobId);
      queue.closed = true;
      const items = queue.order.map((index) => {
        const item = queue.items[index];
        const base = itemPayload(item, { size: item.size });
        return item.status === "done"
          ? { ...base, duration: 2.5 }
          : item.status === "error"
            ? { ...base, error: "Video unavailable" }
            : base;
      });
      const done = items.filter((item) => item.status === "done");
      emit("job:done", {
        jobId,
        result: {
          items,
          succeeded: done.length,
          failed: items.filter((item) => item.status === "error").length,
          totalSize: done.reduce((acc, item) => acc + (queue.items[item.index].size ?? 0), 0),
          totalDuration: done.length * 2.5,
          outdir,
        },
      });
    }, 150);
    running.set(jobId, timer);
    return jobId;
  };

  const backend = {
    app: {
      ready: () => ok({ name: "Media Studio", version: "dev-mock", python: "—", platform: navigator.userAgent }),
      info: () => ok({ name: "Media Studio", version: "dev-mock", python: "—", platform: navigator.userAgent }),
      set_title_bar_theme: () => ok(false),
      set_backdrop: () => ok(false),
      system_accent: () => ok(null),
      set_taskbar_progress: () => ok(undefined),
      notify: () => ok(false),
      set_shell_labels: () => ok(undefined),
      report_error: () => ok(undefined),
    },
    settings: {
      get: () => ok(settings),
      update: (patch: Partial<Settings>) => {
        if (patch.globalHotkey === MOCK_TAKEN_HOTKEY) return Promise.reject(new Error("errors.hotkeyTaken"));
        settings = { ...settings, ...patch, cookies: { ...settings.cookies, ...(patch.cookies ?? {}) } };
        saveSettings(settings);
        return ok(settings);
      },
      reset: () => {
        settings = { ...DEFAULT_SETTINGS };
        saveSettings(settings);
        return ok(settings);
      },
    },
    dialogs: {
      open_files: (types: string[] = [], multiple = true) =>
        ok(
          types.some((t) => t.toLowerCase().includes("pdf"))
            ? ["C:\\Users\\demo\\Documents\\raport.pdf", "C:\\Users\\demo\\Documents\\umowa.pdf"]
            : types.some((t) => t.includes("*.mp4"))
              ? ["C:\\Users\\demo\\Videos\\clip.mp4"]
            : types.some((t) => t.includes("*.txt"))
              ? ["C:\\Users\\demo\\Documents\\notes.txt"]
            : types.some((t) => t.includes("*.apng"))
              ? ["C:\\Users\\demo\\Pictures\\cat.gif", "C:\\Users\\demo\\Pictures\\dance.gif"].slice(0, multiple ? 2 : 1)
            : multiple
              ? ["C:\\Users\\demo\\Pictures\\photo.png", "C:\\Users\\demo\\Pictures\\beach.jpg", "C:\\Users\\demo\\Pictures\\city.webp"]
              : ["C:\\Users\\demo\\Pictures\\photo.png"],
        ),
      open_folder: () => ok("C:\\Users\\demo\\Pictures"),
      save_file: (filename: string) => ok(`C:\\Users\\demo\\Downloads\\${filename || "output"}`),
    },
    system: {
      open_path: () => ok(undefined),
      reveal: () => ok(undefined),
      dependencies: () =>
        ok([
          { id: "ffmpeg", ok: true, detail: "C:\\ffmpeg\\bin\\ffmpeg.exe", usedBy: ["download", "tts"], required: true, installable: false, sizeEstimate: "" },
          { id: "mediainfo", ok: true, detail: "", usedBy: ["duplicates"], required: true, installable: false, sizeEstimate: "" },
          { id: "lama", ok: false, detail: "settings.deps.detailLamaModelOnly", usedBy: ["watermark"], required: false, installable: true, sizeEstimate: "~196 MB" },
        ]),
      install_dependency: (id: string) =>
        simulateJob(
          id === "lama" ? "watermark.install" : id === "rembg" ? "rembg.install" : id.startsWith("whisper_") ? "transcribe.install" : "download.install",
          id,
          { id, ok: true },
          2500,
        ),
      engines: () => ok(engines),
      check_engines: () => ok(engines),
      update_engines: (id: string | null) => {
        const updated = engines.filter((e) => e.updateAvailable && (id == null || e.id === id)).map((e) => e.id);
        engines = engines.map((e) => (updated.includes(e.id) ? { ...e, updateAvailable: false, restartRequired: true, downloaded: true } : e));
        return simulateJob("download.engines", "engines.updateTitle", { updated, engines }, 3000);
      },
      reset_engines: () => {
        engines = engines.map((e) => ({ ...e, restartRequired: e.downloaded !== e.restartRequired, downloaded: false }));
        return ok(engines);
      },
      restart: () => ok(undefined),
      storage_info: () =>
        ok({
          appDataDir: "C:\\Users\\demo\\AppData\\Roaming\\MediaStudio",
          cacheDir: "C:\\Users\\demo\\AppData\\Roaming\\MediaStudio\\cache",
          modelsDir: "C:\\Users\\demo\\AppData\\Local\\MediaStudio\\models",
          binDir: "C:\\Users\\demo\\AppData\\Roaming\\MediaStudio\\bin",
          cacheBytes: 52_428_800,
          cacheFiles: 28,
          modelsBytes: 1_468_006_400,
          modelsFiles: 4,
          binBytes: 73_400_320,
          binFiles: 2,
          totalAppDataBytes: 1_650_000_000,
          totalAppDataFiles: 350,
        }),
      clear_cache: () =>
        ok({
          freedBytes: 52_428_800,
          filesDeleted: 28,
          errors: [],
          success: true,
        }),
      hardware_info: () =>
        ok({
          cpuName: "AMD Ryzen 7 7800X3D 8-Core Processor",
          cpuThreads: 16,
          cpuArchitecture: "AMD64",
          gpus: ["NVIDIA GeForce RTX 4080 (16 GB)"],
          cudaAvailable: true,
          cudaDeviceName: "NVIDIA GeForce RTX 4080",
          cudaVersion: "12.1",
          ramTotalBytes: 34_359_738_368,
          ramAvailBytes: 21_474_836_480,
          osName: "Windows 11 Pro",
        }),
      open_app_data: () => ok(undefined),
      open_logs: () => ok(undefined),
      clipboard_link: () => ok({ url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", target: "download" }),
      path_info: (path: string) => ok({ exists: true, isDir: !path.includes("."), isFile: path.includes("."), name: path.split("\\").pop(), parent: "" }),
    },
    jobs: {
      cancel: (id: string) => {
        const timer = running.get(id);
        if (timer === undefined) return ok(false);
        window.clearInterval(timer);
        running.delete(id);
        emit("job:cancelled", { jobId: id });
        return ok(true);
      },
      retry: (id: string) => {
        const entry = history.find((e) => e.id === id);
        return entry?.status === "error" && entry.replay ? rerun(entry.replay) : ok(null);
      },
      rerun: (id: string) => {
        const entry = history.find((e) => e.id === id);
        return entry?.replay ? rerun(entry.replay) : Promise.reject(new Error("errors.rerunUnsupported"));
      },
      history: () => ok(history),
      remove_history: (id: string) => {
        const before = history.length;
        history = history.filter((e) => e.id !== id);
        return ok(history.length < before);
      },
      clear_history: () => {
        history = [];
        return ok(undefined);
      },
    },
    pdf: {
      inspect: (paths: string[]) => {
        const pages = paths.flatMap((file, f) =>
          Array.from({ length: 3 }, (_, page) => ({
            file,
            fileName: file.split("\\").pop(),
            page,
            width: 595,
            height: 842,
            thumb: fakePageThumb(f, page),
          })),
        );
        const job = simulateJob("pdf.inspect", "", { pageCount: pages.length, errors: [] }, 800);
        void job.then((jobId) => pages.forEach((data) => emit("job:partial", { jobId, data })));
        return job;
      },
      render_page: (_path: string, page: number) => ok(fakePageThumb(0, page)),
      merge: () => simulateJob("pdf.merge", "merged.pdf", { outPath: "C:\\merged.pdf", pageCount: 3, bytes: 1000 }),
      compress: (path: string, outPath: string) =>
        simulateJob("pdf.compress", "compressed.pdf", { inPath: path, outPath, inBytes: 15_000_000, outBytes: 2_400_000, savedBytes: 12_600_000, savedPercent: 84.0 }),
      split: (_path: string, outDir: string) =>
        simulateJob("pdf.split", "split", { files: [`${outDir}\\strona_001.pdf`, `${outDir}\\strona_002.pdf`], count: 2, outDir }),
      pdf_to_images: (_path: string, outDir: string) =>
        simulateJob("pdf.to_images", "images", { files: [`${outDir}\\page_001.png`, `${outDir}\\page_002.png`], count: 2, outDir }),
      images_to_pdf: (_paths: string[], outPath: string) =>
        simulateJob("pdf.from_images", "doc.pdf", { outPath, pageCount: 2, bytes: 500_000 }),
      extract_text: (_path: string, outPath: string) =>
        simulateJob("pdf.extract_text", "text.txt", { outPath, charCount: 1200, bytes: 1200 }),
    },
    duplicates: {
      scan: (_folder: string, mode: string) => {
        const groups = [0, 1, 2].map((g) =>
          Array.from({ length: g === 1 ? 3 : 2 }, (_, i) => ({
            path: `C:\\Users\\demo\\Pictures\\${g === 1 ? "wakacje" : "2024"}\\IMG_${1040 + g * 7}${i ? `_kopia${i}` : ""}.jpg`,
            filename: `IMG_${1040 + g * 7}${i ? `_kopia${i}` : ""}.jpg`,
            size: 3_400_000 - i * 900_000 + g * 120_000,
            width: 4032 - i * 1000,
            height: 3024 - i * 750,
            duration: mode === "video" ? 61_000 : null,
            thumb: fakePhoto(g),
          })),
        );
        return simulateJob(`duplicates.${mode}`, "Pictures", { groups, scanned: 148, failed: 1, mode }, 1500);
      },
      preview: (path: string) => ok(fakePhoto((Number(/IMG_(\d+)/.exec(path)?.[1]) - 1040) / 7)),
      export_csv: (_groups: unknown, outPath: string) => ok(outPath),
      trash: (paths: string[]) => simulateJob("duplicates.trash", "Pictures", { removed: paths, count: paths.length, failed: 0, errors: [] }, 1500),
    },
    tts: {
      voices: () =>
        ok([
          { id: "pl-PL-MarekNeural", name: "Marek", locale: "pl-PL", gender: "Male" },
          { id: "pl-PL-ZofiaNeural", name: "Zofia", locale: "pl-PL", gender: "Female" },
          { id: "en-US-AriaNeural", name: "Aria", locale: "en-US", gender: "Female" },
          { id: "en-US-GuyNeural", name: "Guy", locale: "en-US", gender: "Male" },
          { id: "en-GB-RyanNeural", name: "Ryan", locale: "en-GB", gender: "Male" },
        ]),
      synthesize: () => simulateJob("tts", "speech.mp3", { outPath: "C:\\speech.mp3", bytes: 1000 }),
      audio_url: () => ok(""),
      read_text: (path: string) => ok(`Text from ${path}`),
    },
    download: {
      probe: (url: string) => {
        const auto = { id: "bestvideo+bestaudio/best", kind: "auto", ext: "mp4", height: null, fps: null, vcodec: "auto", acodec: "auto", filesize: null, note: "" };
        const v = (id: string, height: number, size: number, fps = 30) => ({ id, kind: "video", ext: "mp4", height, fps, vcodec: "avc1.640028", acodec: "none", filesize: size, note: "" });
        const a = (id: string, abr: number, ext: string, size: number) => ({ id, kind: "audio", ext, height: null, fps: null, vcodec: "none", acodec: ext === "m4a" ? "mp4a.40.2" : "opus", filesize: size, abr, note: "" });
        const muxed = { id: "18", kind: "muxed", ext: "mp4", height: 360, fps: 30, vcodec: "avc1.42001E", acodec: "mp4a.40.2", filesize: 21_000_000, note: "" };
        return simulateJob("download.probe", url, {
          url,
          id: "demo",
          title: "Jak działa Media Studio – przegląd funkcji",
          uploader: "Demo Channel",
          duration: 754,
          viewCount: 128_400,
          thumbnail: fakePhoto(1),
          ...(url.includes("/photo/") ? { redirect: "instagram" } : {}),
          chapters: [
            { title: "Intro", start: 0, end: 62 },
            { title: "Setup", start: 62, end: 410 },
            { title: "Results", start: 410, end: 754 },
          ],
          ...(url.includes("list=")
            ? {
                isPlaylist: true,
                entries: Array.from({ length: 8 }, (_, i) => ({
                  url: `https://youtube.com/watch?v=demo${i + 1}`,
                  title: `Odcinek ${i + 1}`,
                  id: `demo${i + 1}`,
                  duration: 600 + i * 30,
                })),
              }
            : {}),
          formats: {
            video: [auto, v("401", 2160, 610_000_000, 60), v("137", 1080, 142_000_000), v("136", 720, 64_000_000), muxed],
            audio: [a("251", 160, "webm", 13_000_000), a("140", 129, "m4a", 12_100_000)],
            muxed: [auto, muxed],
          },
        }, 900);
      },
      start: () => simulateJob("download", "Demo video", { title: "Demo video", path: "", outdir: "C:\\Downloads" }),
      batch: (params?: { urls?: string[]; outdir?: string; mode?: string; maxHeight?: number; audioCodec?: string }) => {
        const urls = params?.urls?.filter((u) => u.trim()) ?? [
          "https://youtube.com/watch?v=demo1",
          "https://youtube.com/watch?v=demo2",
        ];
        mockPendingQueue = [];
        return ok(simulateBatch(urls, params?.outdir || "C:\\Downloads", params?.mode, params?.maxHeight, params?.audioCodec));
      },
      pending_queue: () =>
        ok(
          mockPendingQueue.length
            ? { urls: mockPendingQueue, options: { outdir: "C:\\Users\\demo\\Downloads", mode: "audio", audioCodec: "mp3", maxHeight: 0 } }
            : null,
        ),
      resume_queue: (): Promise<string> => {
        const urls = mockPendingQueue;
        mockPendingQueue = [];
        return backend.download.batch({ urls, outdir: "C:\\Users\\demo\\Downloads" });
      },
      discard_queue: () => {
        mockPendingQueue = [];
        return ok(true);
      },
      archive_count: () => ok(mockArchiveCount),
      clear_archive: () => {
        mockArchiveCount = 0;
        return ok(true);
      },
      add_to_batch: (params: { jobId?: string; urls: string[] }) => {
        const queue = params?.jobId ? mockQueues.get(params.jobId) : undefined;
        if (!queue || queue.closed) return ok({ success: false });
        for (const url of params.urls) {
          const index = queue.items.length;
          queue.items.push({ index, url, title: url, status: "pending", percent: 0 });
          queue.order.push(index);
          emit("job:partial", { jobId: params.jobId, data: { index, url, title: url, status: "pending" } });
        }
        return ok({ success: true });
      },
      reorder_batch: (params: { jobId: string; order: number[] }) => {
        const queue = mockQueues.get(params.jobId);
        if (!queue || queue.closed) return ok(false);
        const known = params.order.filter((index) => index >= 0 && index < queue.items.length);
        queue.order = [...known, ...queue.order.filter((index) => !known.includes(index))];
        reportBatch(params.jobId, queue);
        return ok(true);
      },
      skip_batch_item: (params: { jobId: string; index: number }) => {
        const queue = mockQueues.get(params.jobId);
        const item = queue?.items[params.index];
        if (!queue || queue.closed || !item || (item.status !== "pending" && item.status !== "running")) return ok(false);
        item.status = "cancelled";
        emit("job:partial", { jobId: params.jobId, data: { index: item.index, url: item.url, title: item.title, status: "cancelled" } });
        reportBatch(params.jobId, queue);
        return ok(true);
      },
      retry_failed: (jobId: string): Promise<string> => {
        const queue = mockQueues.get(jobId);
        const failed = queue?.items.filter((item) => item.status === "error") ?? [];
        if (!queue && !retriedQueues.has(jobId)) {
          const entry = history.find((e) => e.id === jobId);
          const [params] = (entry?.replay?.method === "download.batch" ? entry.replay.args : []) as [{ outdir?: string }?];
          const urls = (entry?.items ?? []).filter((item) => item.status === "error" && item.url).map((item) => item.url as string);
          if (params && urls.length) {
            retriedQueues.add(jobId);
            return ok(simulateBatch(urls.map((url) => url.replace("fail", "ok")), params.outdir || "C:\\Downloads"));
          }
        }
        if (!queue || failed.length === 0) return Promise.reject(new Error("errors.nothingToRetry"));
        if (queue.closed) {
          mockQueues.delete(jobId);
          return ok(simulateBatch(failed.map((item) => item.url.replace("fail", "ok")), queue.outdir));
        }
        for (const item of failed) {
          item.status = "pending";
          item.percent = 0;
          queue.order = [...queue.order.filter((index) => index !== item.index), item.index];
          emit("job:partial", { jobId, data: { index: item.index, url: item.url, title: item.title, status: "pending", error: null } });
        }
        return ok(jobId);
      },
    },
    watermark: {
      load: (path: string) => ok({ path, width: 1280, height: 800, dataUrl: fakePhoto(0) }),
      lama_available: () => ok(false),
      remove: () => simulateJob("watermark", "image.png", { resultPath: "C:\\cache\\result.png", dataUrl: fakePhoto(2), notice: null }, 1200),
      save: (_r: string, out: string) => ok(out),
    },
    instagram: {
      stop: () => ok(true),
      probe: (url: string) => {
        const profile = !/\/(p|reels?|stories)\//.test(url);
        return simulateJob("instagram.probe", url, {
          url,
          kind: profile ? "profile" : url.includes("/stories/") ? "stories" : "post",
          uploader: "demo.account",
          title: "@demo.account",
          items: Array.from({ length: profile ? 18 : 4 }, (_, index) => ({
            index,
            key: `demo.account_DemoPost${index + 1}`,
            kind: index % 4 === 1 ? "video" : profile && index % 3 === 0 ? "carousel" : "image",
            count: profile && index % 3 === 0 ? 5 : 1,
            width: 1080,
            height: 1350,
            duration: index % 4 === 1 ? 14.5 : null,
            thumbnail: fakePhoto(index + 2),
            selected: true,
          })),
        }, 900);
      },
      start: (params?: { outdir?: string; keys?: string[] }) => {
        const outdir = params?.outdir || "C:\\Downloads";
        const keys = params?.keys ?? ["demo.account_DemoPost1"];
        const files = keys.map((key) => `${outdir}\\${key}.jpg`);
        return simulateJob("instagram", "DemoPost123", { files, keys, failed: 0, size: 2_400_000, duration: 2.1, outdir });
      },
    },
    progress: {
      load_banner: () => ok(""),
      save: (_d: string, outPath: string) => ok({ outPath, bytes: 0 }),
    },
    upscale: {
      load: (path: string) => ok({ path, width: 800, height: 600, hasAlpha: true, dataUrl: fakePhoto(0) }),
      models_status: () => ok({ general: true, anime: false }),
      start: (_params: { path: string; scale?: number }) =>
        simulateJob("upscale", "image.png (4x)", {
          resultPath: "C:\\cache\\upscaled.png",
          width: 3200,
          height: 2400,
          hasAlpha: true,
          dataUrl: fakePhoto(1),
        }, 1500),
      save: (_r: string, out: string) => ok(out),
    },
    rembg: {
      load: (path: string) => ok({ path, width: 800, height: 600, dataUrl: fakePhoto(0) }),
      is_available: () => ok(false),
      remove: () =>
        simulateJob("rembg", "image.png", {
          resultPath: "C:\\cache\\rembg_result.png",
          width: 800,
          height: 600,
          dataUrl: mockCutout(),
          elapsed: 1.2,
        }, 1500),
      save: (_r: string, out: string) => ok(out),
    },
    image_editor: {
      thumbnail: (path: string) =>
        ok({
          width: 1920,
          height: 1080,
          format: "PNG",
          size: 2_400_000,
          dataUrl: /\.pdf$/i.test(path) ? fakePageThumb(0, 0) : mockPicture(path.length),
        }),
      picture: (path: string) => ok({ url: /\.pdf$/i.test(path) ? fakePageThumb(0, 0) : mockPicture(path.length) }),
      sizes: (paths: string[]) => ok(paths.map(() => ({ width: 1920, height: 1080 }))),
      load_preview: (path: string) =>
        ok({
          path,
          fileName: path.split(/[\\/]/).pop() || "photo.png",
          size: 2_400_000,
          width: 1920,
          height: 1080,
          format: "PNG",
          hasAlpha: false,
          dataUrl: mockPicture(path.length),
        }),
      preview_transform: (path: string, ops: unknown) => ok({ ...mockSize(ops), hasAlpha: false, dataUrl: mockPicture(path.length, ops) }),
      preview_result: (path: string, params: Record<string, unknown>) => {
        const file = mockImageFile(path, params, params.operations);
        return ok({ ...file, dataUrl: ["tiff", "pdf"].includes(String(params.format)) ? null : mockPicture(path.length, params.operations) });
      },
      folder_images: (folder: string) => ok([1, 2, 3, 4].map((n) => `${folder}\\IMG_204${n}.png`)),
      start: (params: Record<string, unknown> & { files: string[]; outputDir: string }) => {
        const operations = (params.operations ?? {}) as Record<string, unknown>;
        const results = params.files.map((file) => {
          const name = (file.split("\\").pop() ?? "").replace(/\.[^.]+$/, "");
          const kept = params.format === "original";
          return {
            file,
            dest: `${params.outputDir}\\${name}${kept ? `_edited${file.match(/\.[^.]+$/)?.[0] ?? ""}` : `.${String(params.format)}`}`,
            ...mockImageFile(file, params, operations[file]),
            noGain: false,
          };
        });
        const title = results.length === 1 ? (params.files[0].split("\\").pop() ?? "") : `common.filesTitle|{"count":${results.length}}`;
        return simulateJob("image_editor", title, {
          total: results.length,
          processed: results.length,
          failed: 0,
          inBytes: results.reduce((sum, r) => sum + r.inBytes, 0),
          outBytes: results.reduce((sum, r) => sum + r.outBytes, 0),
          savedPercent: results[0].savedPercent,
          outputDir: params.outputDir,
          outPath: results.length === 1 ? results[0].dest : null,
          files: results.map((r) => r.dest),
          results,
        }, 1200);
      },
    },
    video_sync: {
      probe: (path: string) =>
        ok({
          path,
          fileName: path.split(/[\\/]/).pop() || "clip.mp4",
          size: 45_000_000,
          format: "mp4",
          duration: 184.5,
          hasVideo: true,
          hasAudio: true,
          width: 1920,
          height: 1080,
          fps: 60.0,
          videoCodec: "h264",
          videoIndex: 0,
          hdr: false,
          hasCover: false,
          subtitles: [],
          audioTracks: [
            {
              index: 1,
              streamIndex: 1,
              codec: "aac",
              channels: 2,
              sampleRate: 48000,
              bitrate: 192000,
              title: "Stereo Master",
              language: "eng",
            },
          ],
          thumbnail: fakePhoto(2),
        }),
      waveform: (_path: string, points = 1200, startSec = 0, duration = 30) => {
        const pts: number[] = [];
        for (let i = 0; i < points; i++) {
          const t = i / points;
          const beat = Math.sin(t * 50) * 0.4 + Math.sin(t * 12) * 0.3;
          pts.push(Math.max(0.05, Math.min(1.0, Math.abs(beat) + Math.random() * 0.2)));
        }
        return ok({
          points: pts,
          sampleCount: points * 10,
          duration,
          startSec,
          maxPeak: 0.95,
        });
      },
      frames: (_path: string, startSec: number, duration: number, count: number) =>
        ok({
          frames: Array.from({ length: count }, (_, i) => {
            const time = startSec + ((i + 0.5) * duration) / count;
            return { time, dataUrl: fakePhoto(Math.floor(time / 20)) };
          }),
        }),
      preview: (params: { videoPath: string; offsetSec: number; startSec?: number; duration?: number }) =>
        ok({
          previewUrl: "",
          duration: params.duration || 30,
          offsetSec: params.offsetSec,
          startSec: params.startSec || 0,
          sizeBytes: 1_500_000,
        }),
      start: (params: { outputPath: string; offsetSec: number }) =>
        simulateJob("video_sync", "Audio-Video Sync", {
          outputPath: params.outputPath,
          fileName: params.outputPath.split(/[\\/]/).pop() || "synced.mp4",
          bytes: 45_200_000,
          offsetSec: params.offsetSec,
        }, 1500),
    },
    media_convert: {
      probe: (path: string) =>
        ok({
          path,
          fileName: path.split(/[\\/]/).pop() || "clip.mp4",
          size: 18_000_000,
          format: "mp4",
          duration: 42.5,
          hasVideo: !/\.(mp3|wav|m4a|flac|ogg|opus|aac)$/i.test(path),
          hasAudio: true,
          width: 1280,
          height: 720,
          fps: 30,
          videoCodec: "h264",
          videoIndex: 0,
          hdr: false,
          hasCover: false,
          subtitles: [],
          audioTracks: [],
          thumbnail: fakePhoto(3),
        }),
      frames: (_path: string, startSec: number, duration: number, count: number) =>
        ok({
          frames: Array.from({ length: count }, (_, i) => {
            const time = startSec + ((i + 0.5) * duration) / count;
            return { time, dataUrl: fakePhoto(Math.floor(time / 5)) };
          }),
        }),
      encoders: () => ok({ version: "ffmpeg version 9.0.2-essentials_build-www.gyan.dev", devices: [{ id: "nvenc", codecs: ["h264", "hevc", "av1"] }] }),
      copy_formats: (paths: string[]) => ok(paths.some((p) => /\.(mp3|wav|m4a|flac|ogg|opus|aac)$/i.test(p)) ? []: ["mp4", "mkv", "mov"]),
      start: (params: { paths: string[]; outputDir: string; format: string; codec: string; copy: boolean }) => {
        const encoder = params.copy ? "copy" : params.codec === "vp9" ? "libvpx-vp9" : `${params.codec}_nvenc`;
        const files = params.paths.map((p) => `${params.outputDir}\\${(p.split(/[\\/]/).pop() || "clip").replace(/\.[^.]+$/, "")}.${params.format}`);
        return simulateJob(
          "media_convert",
          params.paths.length === 1 ? params.paths[0].split(/[\\/]/).pop() || "clip" : `${params.paths.length} files`,
          {
            total: files.length,
            converted: files.length,
            failed: 0,
            inBytes: files.length * 18_000_000,
            outBytes: files.length * 7_400_000,
            outputDir: params.outputDir,
            outPath: files.length === 1 ? files[0] : null,
            files,
            encoders: [encoder],
            subtitlesSkipped: 0,
            results: files.map((dest, i) => ({ file: params.paths[i], dest, inBytes: 18_000_000, outBytes: 7_400_000, encoder, subtitlesSkipped: 0 })),
          },
          2200,
        );
      },
    },
    video_to_gif: {
      probe: (path: string) =>
        ok({
          path,
          fileName: path.split(/[\\/]/).pop() || "clip.mp4",
          size: 18_000_000,
          format: "mp4",
          duration: 42.5,
          hasVideo: true,
          hasAudio: true,
          width: 1280,
          height: 720,
          fps: 30,
          videoCodec: "h264",
          videoIndex: 0,
          hdr: false,
          hasCover: false,
          subtitles: [],
          audioTracks: [],
          thumbnail: fakePhoto(3),
          gifsicle: false,
        }),
      frames: (_path: string, startSec: number, duration: number, count: number) =>
        ok({
          frames: Array.from({ length: count }, (_, i) => {
            const time = startSec + ((i + 0.5) * duration) / count;
            return { time, dataUrl: fakePhoto(Math.floor(time / 5)) };
          }),
        }),
      preview: (params: { start: number; end: number; speed: number; fps: number }) => {
        const seconds = (params.end - params.start) / params.speed;
        const shown = Math.min(5, seconds);
        const size = Math.round(shown * params.fps * 18_000);
        return ok({ dataUrl: fakePhoto(4), size, previewSeconds: shown, estimatedSize: Math.round((size * seconds) / shown) });
      },
      start: (params: { outPath: string; start: number; end: number; speed: number; fps: number; width: number }) => {
        const duration = (params.end - params.start) / params.speed;
        const width = params.width || 1280;
        return simulateJob("video_to_gif.render", params.outPath.split(/[\\/]/).pop() || "clip.gif", {
          outPath: params.outPath,
          size: Math.round(duration * params.fps * 18_000),
          width,
          height: Math.round((width * 9) / 16),
          frames: Math.round(duration * params.fps),
          duration,
          fit: null,
        }, 1800);
      },
    },
    montage: {
      start: (params: { clips: Array<{ start: number; end: number }>; outPath: string }) => {
        const duration = params.clips.reduce((sum, clip) => sum + clip.end - clip.start, 0);
        return simulateJob("montage", params.outPath.split("\\").pop() || "film.mp4", {
          outPath: params.outPath,
          clips: params.clips.length,
          duration,
          width: 1920,
          height: 1080,
          bytes: Math.round(duration * 900_000),
        }, 2500);
      },
    },
    playback: {
      source: () => ok({ url: MOCK_FILM }),
      clip: (_path: string, startSec: number) => ok({ url: MOCK_FILM, startSec, duration: 30 }),
    },
    transcribe: {
      models: () =>
        ok([
          { id: "base", depId: "whisper_base", size: 147_880_741, ready: false, translate: true },
          { id: "small", depId: "whisper_small", size: 486_212_372, ready: true, translate: true },
          { id: "turbo", depId: "whisper_turbo", size: 1_621_665_983, ready: false, translate: false },
        ]),
      probe: (path: string) =>
        ok({
          path,
          fileName: path.split(/[\\/]/).pop() || "talk.mp4",
          size: 18_000_000,
          format: "mp4",
          duration: 95.4,
          hasVideo: !/\.(mp3|wav|m4a|flac|ogg|opus|aac)$/i.test(path),
          hasAudio: true,
          width: 1280,
          height: 720,
          fps: 30,
          videoCodec: "h264",
          videoIndex: 0,
          hdr: false,
          hasCover: false,
          subtitles: [],
          audioTracks: [],
          thumbnail: fakePhoto(5),
        }),
      start: (params: { path: string; outPath: string; format: string }) =>
        simulateJob("transcribe", params.path.split(/[\\/]/).pop() || "talk.mp4", {
          outPath: params.outPath,
          format: params.format,
          language: "pl",
          duration: 95.4,
          elapsed: 31.2,
          lines: [
            { start: 0, end: 2.6, text: "Dzień dobry, witam wszystkich." },
            { start: 3.1, end: 7.4, text: "Dzisiaj pokażę, jak zrobić napisy do filmu w kilka minut, bez żadnego kombinowania." },
            { start: 8, end: 10.8, text: "Zaczynamy od wybrania pliku." },
            { start: 11.2, end: 15.6, text: "Program sam rozpozna język i zapisze każde zdanie z czasem." },
            { start: 16.4, end: 19.2, text: "Jeśli coś usłyszy źle, poprawiamy to tutaj." },
            { start: 19.8, end: 23.7, text: "Film skacze do zdania, które akurat czytamy." },
            { start: 24.5, end: 28, text: "Na koniec zapisujemy napisy albo wgrywamy je w obraz." },
            { start: 31, end: 36.5, text: "Druga część to już tylko poprawki." },
            { start: 40, end: 44, text: "Dziękuję za uwagę!" },
          ],
        }, 2500),
      save: (params: { outPath: string }) => ok(params.outPath),
      burn: (params: { path: string; outputDir: string }) => {
        const name = params.path.split(/[\\/]/).pop() || "talk.mp4";
        return simulateJob("transcribe.burn", name, {
          outPath: `${params.outputDir}\\${name.replace(/\.[^.]+$/, "")}_subtitled.mp4`,
          bytes: 24_500_000,
        }, 2500);
      },
    },
    ocr: {
      languages: () => ok([{ tag: "pl", name: "Polski" }, { tag: "en-US", name: "English (United States)" }]),
      images: (params: { paths: string[]; language: string }) =>
        simulateJob(
          "ocr.images",
          params.paths.length === 1 ? params.paths[0].split(/[\\/]/).pop() || "" : `${params.paths.length} files`,
          {
            text: "Zażółć gęślą jaźń.\nFaktura nr 12/2026, Łódź, ul. Piękna 5",
            count: params.paths.length,
            charCount: 56,
            lines: 2,
            language: params.language || "pl",
            elapsed: 0.4,
          },
          900,
        ),
      pdf: (params: { path: string; language: string; outPath?: string }) =>
        simulateJob(
          "ocr.pdf",
          params.path.split(/[\\/]/).pop() || "scan.pdf",
          {
            text: "Umowa najmu\n\nStrona 2: Łódź, 20 listopada 2026",
            charCount: 45,
            pageCount: 3,
            recognized: 2,
            skipped: 1,
            language: params.language || "pl",
            outPath: params.outPath ?? null,
            bytes: params.outPath ? 1_240_000 : null,
            elapsed: 2.1,
          },
          2400,
        ),
      clipboard_image: () => ok(["C:\\Users\\me\\AppData\\Local\\MediaStudio\\cache\\ocr\\clipboard-20261120-101500.png"]),
      save_text: (_text: string, outPath: string) => ok(outPath),
    },
    gif_editor: {
      load: (path: string) =>
        ok({
          path,
          fileName: path.split(/[\\/]/).pop() || "anim.gif",
          size: 3_400_000,
          width: 480,
          height: 270,
          frames: 48,
          duration: 4.8,
          plays: 0,
          format: "gif",
          dataUrl: fakePhoto(path.length),
          gifsicle: false,
        }),
      frames: (_path: string, startSec: number, duration: number, count: number) =>
        ok({
          frames: Array.from({ length: count }, (_, i) => {
            const time = startSec + ((i + 0.5) * duration) / count;
            return { time, dataUrl: fakePhoto(Math.floor(time)) };
          }),
        }),
      preview: (path: string) =>
        ok({ width: 480, height: 270, frames: 48, duration: 4.8, size: 1_900_000, fit: null, dataUrl: fakePhoto(path.length + 1) }),
      start: (params: { path?: string; outPath?: string; files?: string[]; outputDir?: string }) => {
        const files = params.files ?? (params.path ? [params.path] : []);
        const results = files.map((file, i) => ({
          file,
          dest: params.outPath ?? `${params.outputDir}\\${file.split(/[\\/]/).pop()}`,
          width: 480,
          height: 270,
          frames: 48,
          duration: 4.8,
          size: 1_900_000 - i * 100_000,
          originalSize: 3_400_000,
          savedPercent: 44.1 + i,
          fit: null,
        }));
        const title = files.length === 1 ? files[0].split(/[\\/]/).pop() || "" : `${files.length} files`;
        return simulateJob("gif_editor.render", title, {
          total: files.length,
          processed: files.length,
          failed: 0,
          inBytes: 3_400_000 * files.length,
          outBytes: results.reduce((sum, r) => sum + r.size, 0),
          savedPercent: 44.1,
          outPath: results[0]?.dest ?? "",
          outputDir: params.outputDir ?? "",
          files: results.map((r) => r.dest),
          results,
        }, 1800);
      },
    },
  };

  type Method = (...args: unknown[]) => Promise<unknown>;
  const namespaces = backend as unknown as Record<string, Record<string, Method>>;
  for (const [ns, methods] of Object.entries(namespaces)) {
    for (const [name, fn] of Object.entries(methods)) {
      methods[name] = (...args: unknown[]) => {
        currentCall = { method: `${ns}.${name}`, args };
        try {
          return fn(...args);
        } finally {
          currentCall = undefined;
        }
      };
    }
  }
  function rerun(replay: JobReplay): Promise<unknown> {
    const [ns, name] = replay.method.split(".");
    if (replay.method === "download.batch") {
      const [params] = replay.args as [{ urls?: string[]; outdir?: string }];
      return ok(simulateBatch(params?.urls ?? [], params?.outdir || "C:\\Downloads"));
    }
    const fn = namespaces[ns]?.[name];
    return fn ? fn(...replay.args) : Promise.reject(new Error("errors.rerunUnsupported"));
  }
  return backend;
}
