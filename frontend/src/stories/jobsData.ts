// Sample jobs for the stories of the jobs panel, in the shapes the jobs store and the saved history use.

import type { HistoryEntry } from "../lib/types";
import type { JobState } from "../stores/jobs";
import { makeJob } from "./fixtures";

const nowS = () => Date.now() / 1000;

/** Minutes ago, but never before today, so the rows stay under the same day heading late at night. */
function earlierToday(minutes: number): number {
  const midnight = new Date();
  midnight.setHours(0, 1, 0, 0);
  return Math.max(midnight.getTime() / 1000, nowS() - minutes * 60);
}

function daysAgo(days: number, hours: number, minutes: number): number {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hours, minutes, 0, 0);
  return date.getTime() / 1000;
}

const picture = (sky: string, sun: string, hill: string, ground: string) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="${sky}"/><circle cx="236" cy="56" r="24" fill="${sun}"/><path d="M0 132 84 72l62 46 48-30 126 74v18H0z" fill="${hill}"/><path d="M0 150c70-22 150 14 320-8v38H0z" fill="${ground}"/></svg>`,
  );

const MEADOW = picture("#7fa6b8", "#efe2b0", "#4d7458", "#35543f");
const DUSK = picture("#8a6f86", "#f0c79a", "#4b4460", "#332f45");
const SEA = picture("#a9c2c9", "#f6efd9", "#5d8794", "#3a6472");

const VIDEOS = "C:\\Users\\demo\\Videos";
const PICTURES = "C:\\Users\\demo\\Pictures";

export const downloading = (): JobState =>
  makeJob({
    id: "downloading",
    kind: "download",
    title: "Tatry zimą z lotu ptaka: Morskie Oko, Rysy i Dolina Pięciu Stawów Polskich w 4K",
    percent: 37,
    message: "download.status.downloadingVideo",
    params: { stream: 1, streams: 2 },
    startedAt: nowS() - 28,
    meta: { thumb: MEADOW, uploader: "Szlakiem na szczyt", url: "https://www.youtube.com/watch?v=tatry4k" },
    extra: { downloaded: 226e6, total: 612e6, speed: 8.1e6, eta: 48 },
  });

export const runningBatch = (): JobState =>
  makeJob({
    id: "running-batch",
    kind: "download.batch",
    title: "6 linków",
    percent: 58,
    message: "download.status.downloadingMany",
    params: { count: 6 },
    startedAt: nowS() - 190,
    partials: [
      { index: 0, title: "Sintel", status: "done", size: 61e6, url: "https://vimeo.com/1" },
      { index: 1, title: "Tears of Steel", status: "done", size: 74e6, url: "https://vimeo.com/2" },
      { index: 2, title: "Elephants Dream", status: "done", size: 47e6, url: "https://vimeo.com/3" },
      { index: 3, title: "Cosmos Laundromat: pierwszy cykl", status: "running", url: "https://vimeo.com/4" },
      { index: 4, title: "Spring", status: "pending", url: "https://vimeo.com/5" },
      { index: 5, title: "Agent 327", status: "pending", url: "https://vimeo.com/6" },
    ],
    extra: { speed: 5.4e6, running: [{ index: 3, percent: 46, speed: 5.4e6, eta: 31, downloaded: 58e6, total: 126e6 }] },
  });

export const withoutPercent = (): JobState =>
  makeJob({
    id: "without-percent",
    kind: "transcribe",
    title: "Wywiad z dr Anną Lis.mp3",
    percent: null,
    message: "transcribe.status.loadingModel",
    params: {},
    startedAt: nowS() - 9,
  });

export const queued = (): JobState =>
  makeJob({
    id: "queued",
    kind: "media_convert",
    title: "2026-08-14 Wakacje w Chorwacji, dzień 3, rejs na wyspę Vis (oryginał z kamery).mov",
    percent: null,
    message: "jobs.pending",
    params: {},
    startedAt: nowS() - 4,
  });

export const doneWithThumb = (): JobState =>
  makeJob({
    id: "done-thumb",
    kind: "download",
    title: "Koncert w Filharmonii: IX Symfonia, cały zapis z 12 grudnia 2026",
    status: "done",
    percent: 100,
    startedAt: earlierToday(15),
    finishedAt: earlierToday(12),
    message: "download.status.done",
    meta: { thumb: DUSK, uploader: "Filharmonia", url: "https://www.youtube.com/watch?v=ix" },
    result: { path: `${VIDEOS}\\Koncert w Filharmonii.mp4`, size: 1.24e9, height: 1080, ext: "mp4", length: 4210 },
  });

export const done = (): JobState =>
  makeJob({
    id: "done",
    kind: "image_editor",
    title: "IMG_2041.png",
    status: "done",
    percent: 100,
    startedAt: earlierToday(35),
    finishedAt: earlierToday(34),
    message: "imageTools.status.done",
    result: { outPath: `${PICTURES}\\IMG_2041.webp`, inBytes: 1_258_291, outBytes: 319_488, savedPercent: 74.6 },
  });

export const failed = (): JobState =>
  makeJob({
    id: "failed",
    kind: "media_convert",
    title: "Prezentacja zarządu, nagranie z sali konferencyjnej.mkv",
    status: "error",
    percent: 12,
    retryable: true,
    startedAt: earlierToday(48),
    finishedAt: earlierToday(47),
    error: 'errors.fileLocked|{"file":"Prezentacja zarządu, nagranie z sali konferencyjnej.mp4"}',
  });

export const cancelled = (): JobState =>
  makeJob({
    id: "cancelled",
    kind: "upscale",
    title: "portret babci.jpg (4x)",
    status: "cancelled",
    percent: 21,
    startedAt: earlierToday(66),
    finishedAt: earlierToday(65),
  });

export const doneBatch = (): JobState =>
  makeJob({
    id: "done-batch",
    kind: "download.batch",
    title: "4 linki",
    status: "done",
    percent: 100,
    startedAt: earlierToday(92),
    finishedAt: earlierToday(88),
    result: {
      outdir: VIDEOS,
      succeeded: 3,
      failed: 1,
      totalSize: 182e6,
      items: [
        { index: 0, title: "Sintel", status: "done", size: 61e6, url: "https://vimeo.com/1" },
        { index: 1, title: "Tears of Steel", status: "done", size: 74e6, url: "https://vimeo.com/2" },
        { index: 2, title: "Elephants Dream", status: "done", size: 47e6, url: "https://vimeo.com/3" },
        {
          index: 3,
          title: "https://vimeo.com/881230045",
          status: "error",
          url: "https://vimeo.com/881230045",
          error: "Film jest prywatny. Zaloguj się na konto, które ma do niego dostęp.",
        },
      ],
    },
  });

/** Every state a list item can be in, with the name of the state. */
export const STATES: Array<{ label: string; job: () => JobState }> = [
  { label: "W toku, znany postęp", job: downloading },
  { label: "W toku, postęp nieznany", job: withoutPercent },
  { label: "W kolejce", job: queued },
  { label: "W toku, paczka plików", job: runningBatch },
  { label: "Gotowe, z miniaturą", job: doneWithThumb },
  { label: "Gotowe, bez miniatury", job: done },
  { label: "Błąd", job: failed },
  { label: "Anulowane", job: cancelled },
  { label: "Gotowe, paczka z błędem", job: doneBatch },
];

/** Newest first, as the store keeps them. */
export const sessionJobs = (): JobState[] => [
  queued(),
  withoutPercent(),
  downloading(),
  doneWithThumb(),
  done(),
  failed(),
  doneBatch(),
];

const saved = (fields: Partial<HistoryEntry> & Pick<HistoryEntry, "id" | "kind" | "title" | "startedAt">): HistoryEntry => ({
  status: "done",
  finishedAt: fields.startedAt + 40,
  error: null,
  outputs: [],
  available: true,
  singleFile: true,
  replay: { method: `${fields.kind}.start`, args: [{}] },
  ...fields,
});

export const history = (): HistoryEntry[] => [
  saved({
    id: "h-merge",
    kind: "pdf.merge",
    title: "Umowa najmu z załącznikami.pdf",
    startedAt: earlierToday(130),
    outputs: ["C:\\Users\\demo\\Documents\\Umowa najmu z załącznikami.pdf"],
    stats: { pageCount: 14, bytes: 3.4e6 },
  }),
  saved({
    id: "h-sea",
    kind: "download",
    title: "Bałtyk o świcie",
    startedAt: daysAgo(1, 21, 14),
    outputs: [`${VIDEOS}\\Bałtyk o świcie.mp4`],
    stats: { height: 2160, ext: "mp4", length: 742, size: 884e6 },
    meta: { thumb: SEA, uploader: "Kamera nad morzem", url: "https://www.youtube.com/watch?v=baltyk" },
  }),
  saved({
    id: "h-convert",
    kind: "converter",
    title: "WEBP",
    startedAt: daysAgo(1, 18, 2),
    outputs: [`${PICTURES}\\webp\\1.webp`, `${PICTURES}\\webp\\2.webp`],
    singleFile: false,
    stats: { converted: 12, inputBytes: 45e6, outputBytes: 30.2e6 },
  }),
  saved({
    id: "h-rembg",
    kind: "rembg",
    title: "logo na białym tle.png",
    startedAt: daysAgo(1, 17, 40),
    outputs: [`${PICTURES}\\logo.png`],
    available: false,
    stats: { width: 2400, height: 1600 },
  }),
  saved({
    id: "h-failed",
    kind: "download",
    title: "https://vimeo.com/76979871",
    status: "error",
    startedAt: daysAgo(1, 9, 25),
    error: "Film jest prywatny. Zaloguj się na konto, które ma do niego dostęp.",
    meta: { url: "https://vimeo.com/76979871" },
  }),
  saved({
    id: "h-tts",
    kind: "tts",
    title: "Zaproszenie na jubileusz.mp3",
    startedAt: daysAgo(4, 13, 51),
    outputs: ["C:\\Users\\demo\\Music\\Zaproszenie na jubileusz.mp3"],
    stats: { bytes: 1.9e6 },
  }),
  saved({
    id: "h-gif",
    kind: "video_to_gif.render",
    title: "skok do wody.gif",
    startedAt: daysAgo(4, 13, 20),
    outputs: [`${PICTURES}\\skok do wody.gif`],
    stats: { width: 480, height: 270, frames: 96, size: 5.1e6 },
  }),
  saved({
    id: "h-ocr",
    kind: "ocr.pdf",
    title: "Skan instrukcji pralki.pdf",
    startedAt: daysAgo(4, 11, 7),
    outputs: ["C:\\Users\\demo\\Documents\\Skan instrukcji pralki.pdf"],
    stats: { pageCount: 38, language: "pl", bytes: 12e6 },
  }),
];
