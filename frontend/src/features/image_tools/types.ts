export interface PreviewData {
  path: string;
  fileName: string;
  size: number;
  width: number;
  height: number;
  format: string;
  hasAlpha: boolean;
  dataUrl: string;
}

export interface TransformResult {
  width: number;
  height: number;
  hasAlpha: boolean;
  dataUrl: string;
}

/** The finished file of one image, not saved yet. */
export interface ImageResult {
  width: number;
  height: number;
  inBytes: number;
  outBytes: number;
  savedPercent: number;
  /** Null for formats the window cannot show, such as TIFF. */
  dataUrl: string | null;
}

export interface SaveResult {
  total: number;
  processed: number;
  failed: number;
  inBytes: number;
  outBytes: number;
  outputDir: string;
  /** The one saved file; null for several. */
  outPath: string | null;
  files: string[];
  results: {
    file: string;
    dest: string;
    width: number;
    height: number;
    inBytes: number;
    outBytes: number;
    savedPercent: number;
    /** The original was already as small and was copied. */
    noGain: boolean;
  }[];
}

export interface ImageOperations {
  resizeActive: boolean;
  /** Size of the finished picture, after the crop and the turn. */
  targetWidth?: number;
  targetHeight?: number;
  lockAspect: boolean;
  /** Proportions kept while `lockAspect` is on, when they are not the picture's own. */
  aspectRatio?: number;
  filter: "lanczos" | "bicubic" | "bilinear" | "nearest";
  scalePercent?: number;

  /** The crop is kept in pixels of the file, before the turn; its proportions as they are seen after it. */
  cropActive: boolean;
  cropPreset: string;
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;

  rotation: number;
  flipH: boolean;
  flipV: boolean;

  /** Natural size of the image the crop and resize values were set on. */
  baseWidth?: number;
  baseHeight?: number;
}

export const createDefaultOperations = (width = 0, height = 0): ImageOperations => ({
  resizeActive: false,
  lockAspect: true,
  filter: "lanczos",
  cropActive: false,
  cropPreset: "free",
  cropX: 0,
  cropY: 0,
  cropW: width || 0,
  cropH: height || 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  baseWidth: width || undefined,
  baseHeight: height || undefined,
});
