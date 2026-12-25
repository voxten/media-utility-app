// How the edited images are written: file format and the kind of compression that format offers.

import { fileExtension, type ImageOutputFormat } from "../../lib/fileTypes";

export type CompressionMode = "quality" | "target" | "lossless";
/** PNG has its own choice: its quality cannot be set, only the number of colours. */
export type PngMode = "lossless" | "colors" | "target";

export interface Compression {
  format: ImageOutputFormat;
  mode: CompressionMode;
  pngMode: PngMode;
  quality: number;
  targetKb: string;
}

export const DEFAULT_COMPRESSION: Compression = {
  format: "original",
  mode: "quality",
  pngMode: "lossless",
  quality: 80,
  targetKb: "500",
};

const ALIASES: Record<string, string> = { jpg: "jpeg", tif: "tiff" };

/** The format a file will be saved in, e.g. "jpeg" for photo.jpg kept in its own format. */
export function outputFormat(format: ImageOutputFormat, file: string): string {
  if (format !== "original") return format;
  const ext = fileExtension(file).slice(1);
  return ALIASES[ext] ?? ext;
}

export type AnyMode = CompressionMode | PngMode;

const MODES: Record<string, AnyMode[]> = {
  png: ["lossless", "colors", "target"],
  jpeg: ["quality", "target"],
  webp: ["quality", "target", "lossless"],
};

/** What can be chosen for a format; empty for formats that are written one way only. */
export const modesFor = (format: string): AnyMode[] => MODES[format] ?? [];

export function currentMode({ mode, pngMode }: Compression, format: string): AnyMode {
  const chosen = format === "png" ? pngMode : mode;
  const modes = modesFor(format);
  return modes.includes(chosen) ? chosen : (modes[0] ?? "quality");
}

/** Chooses a mode. A size limit holds for every file of a batch, whatever its format. */
export function withMode(compression: Compression, format: string, next: AnyMode): Partial<Compression> {
  if (next === "target") return { mode: "target", pngMode: "target" };
  const png = format === "png";
  const mode = png ? (compression.mode === "target" ? DEFAULT_COMPRESSION.mode : compression.mode) : (next as CompressionMode);
  const pngMode = png ? (next as PngMode) : compression.pngMode === "target" ? DEFAULT_COMPRESSION.pngMode : compression.pngMode;
  return { mode, pngMode };
}

/** The backend's parameters. */
export const compressionParams = ({ format, mode, pngMode, quality, targetKb }: Compression) => ({
  format,
  mode,
  pngMode,
  quality,
  ...(mode === "target" ? { targetKb: Number(targetKb) || Number(DEFAULT_COMPRESSION.targetKb) } : {}),
});
