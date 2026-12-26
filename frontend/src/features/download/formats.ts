// Rows of the quality list and the file name shown before a download starts.

import { formatName } from "../../lib/fileTypes";
import type { Format, Mode } from "./types";

const CODEC_NAMES: Array<[RegExp, string]> = [
  [/^(av01|av1)/i, "AV1"],
  [/^(vp0?9)/i, "VP9"],
  [/^(hev1|hvc1|hevc|h265)/i, "H.265"],
  [/^(avc|h264)/i, "H.264"],
  [/^mp4a|^aac/i, "AAC"],
  [/^opus/i, "Opus"],
  [/^vorbis/i, "Vorbis"],
];

const realCodec = (codec: string) => (codec && codec !== "none" && codec !== "auto" ? codec : "");

export function codecName(codec: string): string {
  return CODEC_NAMES.find(([pattern]) => pattern.test(codec))?.[1] ?? realCodec(codec).split(".")[0];
}

const byQuality = (a: Format, b: Format) =>
  (b.height ?? 0) - (a.height ?? 0) || (b.fps ?? 0) - (a.fps ?? 0) || Number(b.ext === "mp4") - Number(a.ext === "mp4");

/** Formats from the best down; "auto" stays first and audio keeps the backend's order (largest first). */
export function sortFormats(formats: Format[]): Format[] {
  const auto = formats.filter((f) => f.kind === "auto");
  return [...auto, ...formats.filter((f) => f.kind !== "auto").sort(byQuality)];
}

/** One row per resolution (or audio bitrate), so a site with twenty variants still gives a short list. */
export function mainFormats(sorted: Format[], selectedId: string): Format[] {
  const seen = new Set<string>();
  const hasHeights = sorted.some((f) => f.height != null);
  return sorted.filter((f) => {
    if (f.kind === "auto") return true;
    const known = hasHeights && f.kind !== "audio" ? f.height != null : true;
    const key = f.kind === "audio" ? `${Math.round(f.abr ?? 0)} ${f.ext}` : `${f.height ?? `${f.note} ${f.ext}`}`;
    const first = known && !seen.has(key);
    if (known) seen.add(key);
    return first || f.id === selectedId;
  });
}

/** What the format adds to its label: frame rate, container and, in the full list, codec and the site's note. */
export function formatSpec(format: Format, formats: Format[], detailed: boolean): string {
  const shown = format.kind === "auto" ? (sortFormats(formats).find((f) => f.height != null) ?? format) : format;
  const video = shown.kind !== "audio";
  return [
    format.kind === "auto" && shown.height ? `${shown.height}p` : "",
    video && shown.fps && shown.fps > 30 ? `${Math.round(shown.fps)} fps` : "",
    formatName(format.ext),
    detailed && format.kind !== "auto" ? codecName(video ? shown.vcodec : shown.acodec) : "",
    detailed && !video ? shown.note : "",
  ]
    .filter(Boolean)
    .join(", ");
}

/** Bytes a choice downloads: a format without sound comes with the best audio track. Null when the site does not say. */
export function downloadSize(format: Format, formats: Record<Mode, Format[]>): number | null {
  if (!format.filesize) return null;
  return format.filesize + (format.kind === "video" ? (formats.audio[0]?.filesize ?? 0) : 0);
}

// What yt-dlp puts in place of the characters Windows does not allow in file names.
const FILE_NAME_CHARS: Record<string, string> = {
  '"': "＂", "*": "＊", ":": "：", "<": "＜", ">": "＞", "?": "？", "|": "｜", "/": "⧸", "\\": "⧹",
};

/** Extension of the finished file: videos end up as MP4, AAC audio in an M4A file. */
export const outputExt = (mode: Mode, audioCodec: string) => (mode !== "audio" ? "mp4" : audioCodec === "aac" ? "m4a" : audioCodec);

export function exampleFileName(template: string, media: { title: string; id: string; ext: string }): string {
  const safe = (text: string) => text.replace(/["*:<>?|/\\]/g, (c) => FILE_NAME_CHARS[c]);
  return template.replace(/\{(title|id|ext)\}/g, (_, key: "title" | "id" | "ext") => safe(media[key]));
}
