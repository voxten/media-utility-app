// The groups of similar files a scan has found.

export type Mode = "image" | "video";

export interface MediaItem {
  path: string;
  filename: string;
  size: number;
  width: number | null;
  height: number | null;
  /** Milliseconds, videos only. */
  duration: number | null;
  thumb: string | null;
}

export interface Group {
  /** The file worth keeping: highest resolution, then the largest file. */
  best: MediaItem;
  copies: MediaItem[];
  /** The best file, then its copies. */
  files: MediaItem[];
}

export const pixels = (item: MediaItem) => (item.width ?? 0) * (item.height ?? 0);
export const bytesOf = (items: MediaItem[]) => items.reduce((sum, item) => sum + item.size, 0);
export const filesOf = (groups: Group[]) => groups.flatMap((group) => group.files);

export function toGroup(items: MediaItem[]): Group {
  const files = [...items].sort((a, b) => pixels(b) - pixels(a) || b.size - a.size);
  return { best: files[0], copies: files.slice(1), files };
}

/** Groups left once `removed` files are gone; a file without a copy is no longer listed. */
export function withoutFiles(groups: Group[], removed: ReadonlySet<string>): Group[] {
  return groups
    .map((group) => group.files.filter((item) => !removed.has(item.path)))
    .filter((files) => files.length > 1)
    .map(toGroup);
}

/** Where to go on from `focused` when only `left` stays on the list: the nearest file below, else above. */
export function nearestLeft(groups: Group[], focused: string, left: Group[]): string | null {
  const paths = filesOf(groups).map((item) => item.path);
  const stays = new Set(filesOf(left).map((item) => item.path));
  const at = Math.max(0, paths.indexOf(focused));
  return paths.slice(at).find((path) => stays.has(path)) ?? paths.slice(0, at).reverse().find((path) => stays.has(path)) ?? null;
}

/** Heights in the list, in pixels; tokens.css draws the header, a group's line and a row with the same ones. */
export const HEAD_HEIGHT = 32;
export const LINE_HEIGHT = 38;
export const ROW_HEIGHT = 46;

/** Where each group starts below the header, then where the last one ends. */
export function groupTops(groups: Group[]): number[] {
  const tops = [0];
  for (const { files } of groups) tops.push(tops[tops.length - 1] + LINE_HEIGHT + files.length * ROW_HEIGHT);
  return tops;
}

/** First group reaching below `from`, and the one after the last that starts above `to`. */
export function groupsBetween(tops: number[], from: number, to: number): [number, number] {
  const count = tops.length - 1;
  const first = tops.findIndex((_, i) => i < count && tops[i + 1] > from);
  if (first < 0) return [count, count];
  const end = tops.findIndex((top, i) => i > first && top >= to);
  return [first, end < 0 ? count : Math.min(end, count)];
}

/** Folder of `path` inside the scanned `root`; files lying directly in it get the name of `root`. */
export function folderIn(root: string, path: string): string {
  const base = root.replace(/[\\/]+$/, "");
  const folder = path.slice(0, Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/")));
  return folder.slice(base.length + 1) || base.split(/[\\/]/).pop() || base;
}
