export type Mode = "video" | "audio" | "muxed";
export type BatchMode = "video" | "audio";

export const AUDIO_CODECS = ["mp3", "m4a", "flac", "wav", "aac", "opus"];

export interface Format {
  id: string;
  kind: "auto" | "video" | "audio" | "muxed";
  ext: string;
  height: number | null;
  fps: number | null;
  vcodec: string;
  acodec: string;
  filesize: number | null;
  abr?: number | null;
  note: string;
}

export interface PlaylistEntry {
  url: string;
  title: string;
  id: string;
  duration: number | null;
}

export interface ProbeResult {
  url: string;
  /** The site's id of the media, used in file names. */
  id?: string;
  title: string;
  uploader: string;
  duration: number | null;
  viewCount: number | null;
  thumbnail: string | null;
  isPlaylist?: boolean;
  /** Set when the link holds photos rather than a video: the tool that downloads them. */
  redirect?: "instagram";
  chapters?: Array<{ title: string; start: number; end: number }>;
  entries?: PlaylistEntry[];
  formats: Record<Mode, Format[]>;
}

export interface BatchItem {
  index: number;
  url: string;
  status: "pending" | "running" | "done" | "error" | "skipped" | "cancelled";
  title?: string;
  error?: string;
  percent?: number;
  size?: number;
  /** Elapsed download time in seconds. */
  duration?: number;
  /** Media metadata streamed from the backend. */
  thumbnail?: string | null;
  uploader?: string | null;
  /** Media runtime in seconds. */
  length?: number | null;
  height?: number | null;
  ext?: string | null;
  site?: string | null;
  /** Live transfer stats for running items. */
  speed?: number;
  eta?: number;
  downloaded?: number;
  total?: number;
}
