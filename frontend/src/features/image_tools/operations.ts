// Editor state → the backend's operation dict. The backend crops, turns, flips and then resizes, so the
// crop is in pixels of the file (`baseWidth` × `baseHeight`) and the size is the one of the finished picture.
// fitOps carries both over to an image of another size, which "Apply to all" relies on.

import type { CropRect } from "../../components/InteractiveCropOverlay";
import { createDefaultOperations, type ImageOperations } from "./types";

export const CROP_RATIOS: Record<string, number> = { "1_1": 1, "16_9": 16 / 9, "9_16": 9 / 16, "4_3": 4 / 3, "3_2": 3 / 2 };
const TURNED_PRESETS: Record<string, string> = { "1_1": "1_1", "16_9": "9_16", "9_16": "16_9", original: "original" };

export interface Size {
  width: number;
  height: number;
}

export type Turn = Pick<ImageOperations, "rotation" | "flipH" | "flipV">;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const sameRatio = (a: Size, b: Size) => Math.abs(a.width / a.height / (b.width / b.height) - 1) < 0.01;

export const isOnSide = (rotation: number) => rotation % 180 !== 0;
const turnedSize = ({ width, height }: Size, rotation: number): Size =>
  isOnSide(rotation) ? { width: height, height: width } : { width, height };

function rotateRect({ x, y, w, h }: CropRect, rotation: number, { width, height }: Size): CropRect {
  if (rotation === 90) return { x: height - y - h, y: x, w: h, h: w };
  if (rotation === 180) return { x: width - x - w, y: height - y - h, w, h };
  if (rotation === 270) return { x: y, y: width - x - w, w: h, h: w };
  return { x, y, w, h };
}

const flipRect = (rect: CropRect, { flipH, flipV }: Turn, { width, height }: Size): CropRect => ({
  ...rect,
  x: flipH ? width - rect.x - rect.w : rect.x,
  y: flipV ? height - rect.y - rect.h : rect.y,
});

/** Where a part of the `size` picture is seen after the turn and the flips. */
export const turnRect = (rect: CropRect, turn: Turn, size: Size): CropRect =>
  flipRect(rotateRect(rect, turn.rotation, size), turn, turnedSize(size, turn.rotation));

/** The opposite of `turnRect`; `size` is still the one before the turn. */
export function unturnRect(rect: CropRect, turn: Turn, size: Size): CropRect {
  const turned = turnedSize(size, turn.rotation);
  return rotateRect(flipRect(rect, turn, turned), (360 - turn.rotation) % 360, turned);
}

const cropOf = (ops: ImageOperations, { width, height }: Size): CropRect =>
  ops.cropActive ? { x: ops.cropX, y: ops.cropY, w: ops.cropW, h: ops.cropH } : { x: 0, y: 0, w: width, h: height };

/** The crop as it is seen on the turned picture. */
export const seenCrop = (ops: ImageOperations, size: Size): CropRect => turnRect(cropOf(ops, size), ops, size);

/** Size of the turned picture without the crop. */
export const seenSize = (ops: ImageOperations, size: Size): Size => turnedSize(size, ops.rotation);

/** Size of the picture after the crop and the turn, before it is resized. */
export function croppedSize(ops: ImageOperations, size: Size): Size {
  const { w, h } = cropOf(ops, size);
  return turnedSize({ width: w, height: h }, ops.rotation);
}

/** Keeps the chosen size in step with a picture whose own size was `before` and is `after` now. */
function followSize(ops: ImageOperations, before: Size, after: Size): ImageOperations {
  if (!ops.resizeActive || !ops.targetWidth || !ops.targetHeight) return ops;
  if (ops.scalePercent) return { ...ops, ...scaled(after, ops.scalePercent) };
  if (sameRatio({ width: ops.targetWidth, height: ops.targetHeight }, after)) return ops;
  return {
    ...ops,
    aspectRatio: undefined,
    targetWidth: Math.max(1, Math.round((ops.targetWidth * after.width) / before.width)),
    targetHeight: Math.max(1, Math.round((ops.targetHeight * after.height) / before.height)),
  };
}

const scaled = ({ width, height }: Size, percent: number) => ({
  targetWidth: Math.max(1, Math.round((width * percent) / 100)),
  targetHeight: Math.max(1, Math.round((height * percent) / 100)),
});

/** Crops to a part of the turned picture. */
export function withCrop(ops: ImageOperations, size: Size, rect: CropRect, preset: string): ImageOperations {
  const { x, y, w, h } = unturnRect(rect, ops, size);
  const cropActive = x > 0 || y > 0 || w < size.width || h < size.height;
  const next = { ...ops, cropActive, cropPreset: cropActive ? preset : "free", cropX: x, cropY: y, cropW: w, cropH: h };
  return followSize(next, croppedSize(ops, size), croppedSize(next, size));
}

export function withQuarterTurn(ops: ImageOperations, clockwise: boolean): ImageOperations {
  // The backend flips after it turns, so a picture flipped once turns the other way.
  const step = clockwise === (ops.flipH === ops.flipV) ? 90 : 270;
  return {
    ...ops,
    rotation: (ops.rotation + step) % 360,
    cropPreset: TURNED_PRESETS[ops.cropPreset] ?? "free",
    targetWidth: ops.targetHeight,
    targetHeight: ops.targetWidth,
    aspectRatio: ops.aspectRatio && 1 / ops.aspectRatio,
  };
}

/** The largest part of `within`, around its middle, with the given proportions. */
export function centeredRect(ratio: number, within: CropRect): CropRect {
  const w = Math.min(within.w, Math.round(within.h * ratio));
  const h = Math.min(within.h, Math.round(w / ratio));
  return { x: within.x + Math.round((within.w - w) / 2), y: within.y + Math.round((within.h - h) / 2), w, h };
}

export const withoutResize = (ops: ImageOperations): ImageOperations => ({
  ...ops,
  resizeActive: false,
  scalePercent: undefined,
  aspectRatio: undefined,
  targetWidth: undefined,
  targetHeight: undefined,
});

export function withScale(ops: ImageOperations, size: Size, percent: number): ImageOperations {
  return { ...withoutResize(ops), resizeActive: true, scalePercent: percent, ...scaled(croppedSize(ops, size), percent) };
}

/** Exactly this size; a picture of another shape is cropped around its middle instead of being stretched. */
export function withResolution(ops: ImageOperations, size: Size, target: Size): ImageOperations {
  const ratio = target.width / target.height;
  const preset = Object.keys(CROP_RATIOS).find((key) => Math.abs(CROP_RATIOS[key] / ratio - 1) < 0.01) ?? "free";
  const unsized = withoutResize(ops);
  const cropped = sameRatio(croppedSize(ops, size), target)
    ? unsized
    : withCrop(unsized, size, centeredRect(ratio, seenCrop(ops, size)), preset);
  return { ...cropped, resizeActive: true, targetWidth: target.width, targetHeight: target.height };
}

/** Changes one side; the other one follows while the proportions are locked. */
export function withSide(ops: ImageOperations, size: Size, side: "width" | "height", value: number): ImageOperations {
  const own = croppedSize(ops, size);
  const ratio = ops.aspectRatio ?? own.width / own.height;
  const shown = ops.resizeActive ? { width: ops.targetWidth ?? own.width, height: ops.targetHeight ?? own.height } : own;
  const width = side === "width" ? value : ops.lockAspect ? Math.max(1, Math.round(value * ratio)) : shown.width;
  const height = side === "height" ? value : ops.lockAspect ? Math.max(1, Math.round(value / ratio)) : shown.height;
  return { ...ops, resizeActive: true, scalePercent: undefined, targetWidth: width, targetHeight: height };
}

export function withLock(ops: ImageOperations, lockAspect: boolean): ImageOperations {
  const aspectRatio = lockAspect && ops.targetWidth && ops.targetHeight ? ops.targetWidth / ops.targetHeight : undefined;
  return { ...ops, lockAspect, aspectRatio };
}

/** The same edit for an image of `width` × `height`: crop and resize keep their place and share of the picture. */
export function fitOps(ops: ImageOperations, width: number, height: number): ImageOperations {
  const base = { width: ops.baseWidth || width, height: ops.baseHeight || height };
  const next: ImageOperations = { ...ops, baseWidth: width, baseHeight: height };
  if (!width || !height || (base.width === width && base.height === height)) return next;
  const sx = width / base.width;
  const sy = height / base.height;

  if (ops.cropActive) {
    // A preset ratio (1:1, 16:9 …) stays that ratio; a free crop keeps its share of each side.
    const uniform = CROP_RATIOS[ops.cropPreset] ? Math.min(sx, sy) : 0;
    const w = clamp(Math.round(ops.cropW * (uniform || sx)), 1, width);
    const h = clamp(Math.round(ops.cropH * (uniform || sy)), 1, height);
    next.cropX = clamp(Math.round((ops.cropX + ops.cropW / 2) * sx - w / 2), 0, width - w);
    next.cropY = clamp(Math.round((ops.cropY + ops.cropH / 2) * sy - h / 2), 0, height - h);
    next.cropW = w;
    next.cropH = h;
  } else {
    Object.assign(next, { cropX: 0, cropY: 0, cropW: width, cropH: height });
  }
  return followSize(next, croppedSize(ops, base), croppedSize(next, { width, height }));
}

/** The backend's operation dict for an image of the given natural size. */
export function compileOps(ops: ImageOperations, width: number, height: number): Record<string, unknown> {
  const fitted = fitOps(ops, width, height);
  const res: Record<string, unknown> = {};
  const { cropX, cropY, cropW, cropH, targetWidth, targetHeight, scalePercent, filter } = fitted;
  if (fitted.cropActive && cropW > 0 && cropH > 0 && (cropW < width || cropH < height || cropX > 0 || cropY > 0)) {
    res.crop = {
      x: Math.max(0, cropX),
      y: Math.max(0, cropY),
      width: Math.min(width - cropX, cropW),
      height: Math.min(height - cropY, cropH),
    };
  }
  if (fitted.rotation !== 0) res.rotate = fitted.rotation;
  if (fitted.flipH) res.flip_h = true;
  if (fitted.flipV) res.flip_v = true;
  if (fitted.resizeActive) {
    const own = croppedSize(fitted, { width, height });
    if (scalePercent) {
      if (scalePercent !== 100) res.resize = { percent: scalePercent, filter };
    } else if (targetWidth && targetHeight && (targetWidth !== own.width || targetHeight !== own.height)) {
      res.resize = { width: targetWidth, height: targetHeight, filter };
    }
  }
  return res;
}

export const isEdited = (ops: ImageOperations | undefined) =>
  !!ops && (ops.resizeActive || ops.cropActive || ops.rotation !== 0 || ops.flipH || ops.flipV);

const FILTERS = ["lanczos", "bicubic", "bilinear", "nearest"] as const;

/** The editor state of a saved operation dict, for an image of the given natural size. */
export function opsFromOperations(operations: Record<string, unknown>, width: number, height: number): ImageOperations {
  const ops = createDefaultOperations(width, height);
  const crop = operations.crop as { x: number; y: number; width: number; height: number } | undefined;
  if (crop) Object.assign(ops, { cropActive: true, cropX: crop.x, cropY: crop.y, cropW: crop.width, cropH: crop.height });
  if (typeof operations.rotate === "number") ops.rotation = operations.rotate;
  ops.flipH = operations.flip_h === true;
  ops.flipV = operations.flip_v === true;
  const resize = operations.resize as { percent?: number; width?: number; height?: number; filter?: string } | undefined;
  if (!resize) return ops;
  ops.filter = FILTERS.find((filter) => filter === resize.filter) ?? "lanczos";
  if (resize.percent) return withScale(ops, { width, height }, resize.percent);
  const sized = { ...ops, resizeActive: true, targetWidth: resize.width, targetHeight: resize.height };
  return withLock(sized, true);
}
