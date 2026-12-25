// Single source of truth for navigation, the Home page and routing.

import {
  ArrowDownload24Filled,
  ArrowDownload24Regular,
  ArrowMaximize24Filled,
  ArrowMaximize24Regular,
  ArrowMinimize24Filled,
  ArrowMinimize24Regular,
  bundleIcon,
  ClosedCaption24Filled,
  ClosedCaption24Regular,
  Crop24Filled,
  Crop24Regular,
  DataBarHorizontal24Filled,
  DataBarHorizontal24Regular,
  DocumentMultiple24Filled,
  DocumentMultiple24Regular,
  FilmstripImage24Filled,
  FilmstripImage24Regular,
  FolderSearch24Filled,
  FolderSearch24Regular,
  VideoSwitch24Filled,
  VideoSwitch24Regular,
  Gif24Filled,
  Gif24Regular,
  ImageArrowForward24Filled,
  ImageArrowForward24Regular,
  ImageEdit24Filled,
  ImageEdit24Regular,
  ImageMultiple24Filled,
  ImageMultiple24Regular,
  PersonVoice24Filled,
  PersonVoice24Regular,
  ScanText24Filled,
  ScanText24Regular,
  Timeline24Filled,
  Timeline24Regular,
  Wand24Filled,
  Wand24Regular,
  type FluentIcon,
} from "@fluentui/react-icons";
import {
  DocumentCompress24,
  DocumentConvert24,
  DocumentExtract24,
  DocumentSplit24,
} from "./customIcons";
import type { MediaKind } from "../lib/fileTypes";

export type CategoryId = "download" | "video" | "gif" | "image" | "text" | "pdf" | "system" | "generators";

export interface ToolDefinition {
  id: string;
  category: CategoryId;
  icon: FluentIcon;
  /** File kinds the tool takes from "Send to"; an object opens a sub-tab, whose name is shown next to the tool. */
  accepts?: Partial<Record<MediaKind, true | { subTab: string; noteKey: string }>>;
  /** Shows the FFmpeg install banner while FFmpeg is missing. */
  needsFfmpeg?: boolean;
}

export const CATEGORIES: CategoryId[] = ["download", "video", "gif", "image", "text", "pdf", "system", "generators"];

export const TOOLS: ToolDefinition[] = [
  { id: "media_convert", category: "video", icon: bundleIcon(VideoSwitch24Filled, VideoSwitch24Regular), accepts: { video: true, audio: true }, needsFfmpeg: true },
  { id: "download", category: "download", icon: bundleIcon(ArrowDownload24Filled, ArrowDownload24Regular), needsFfmpeg: true },
  { id: "instagram", category: "download", icon: bundleIcon(ImageMultiple24Filled, ImageMultiple24Regular) },
  { id: "video_sync", category: "video", icon: bundleIcon(Timeline24Filled, Timeline24Regular), accepts: { video: true }, needsFfmpeg: true },
  { id: "video_to_gif", category: "gif", icon: bundleIcon(FilmstripImage24Filled, FilmstripImage24Regular), accepts: { video: true }, needsFfmpeg: true },
  { id: "gif_editor", category: "gif", icon: bundleIcon(Gif24Filled, Gif24Regular), accepts: { gif: true } },
  { id: "compressor", category: "image", icon: bundleIcon(ArrowMinimize24Filled, ArrowMinimize24Regular), accepts: { image: true } },
  { id: "image_tools", category: "image", icon: bundleIcon(Crop24Filled, Crop24Regular), accepts: { image: true } },
  { id: "converter", category: "image", icon: bundleIcon(ImageArrowForward24Filled, ImageArrowForward24Regular), accepts: { image: true, gif: true } },
  { id: "rembg", category: "image", icon: bundleIcon(Wand24Filled, Wand24Regular), accepts: { image: true } },
  { id: "upscale", category: "image", icon: bundleIcon(ArrowMaximize24Filled, ArrowMaximize24Regular), accepts: { image: true } },
  { id: "watermark", category: "image", icon: bundleIcon(ImageEdit24Filled, ImageEdit24Regular), accepts: { image: true } },
  { id: "tts", category: "text", icon: bundleIcon(PersonVoice24Filled, PersonVoice24Regular) },
  { id: "transcribe", category: "text", icon: bundleIcon(ClosedCaption24Filled, ClosedCaption24Regular), accepts: { video: true, audio: true }, needsFfmpeg: true },
  { id: "ocr", category: "text", icon: bundleIcon(ScanText24Filled, ScanText24Regular), accepts: { image: true, gif: true, pdf: true } },
  { id: "pdf", category: "pdf", icon: bundleIcon(DocumentMultiple24Filled, DocumentMultiple24Regular), accepts: { pdf: true } },
  { id: "pdf_compress", category: "pdf", icon: DocumentCompress24, accepts: { pdf: true } },
  { id: "pdf_split", category: "pdf", icon: DocumentSplit24, accepts: { pdf: true } },
  {
    id: "pdf_convert",
    category: "pdf",
    icon: DocumentConvert24,

    accepts: {
      image: { subTab: "imagesToPdf", noteKey: "pdf.convert.imagesToPdf" },
      gif: { subTab: "imagesToPdf", noteKey: "pdf.convert.imagesToPdf" },
      pdf: { subTab: "pdfToImages", noteKey: "pdf.convert.pdfToImages" },
    },
  },
  { id: "pdf_extract", category: "pdf", icon: DocumentExtract24, accepts: { pdf: true } },
  { id: "duplicates", category: "system", icon: bundleIcon(FolderSearch24Filled, FolderSearch24Regular) },
  { id: "progress", category: "generators", icon: bundleIcon(DataBarHorizontal24Filled, DataBarHorizontal24Regular) },
];

export const toolById = (id: string) => TOOLS.find((tool) => tool.id === id);

// Job kinds whose prefix is not the id of the tool that started them.
const JOB_KIND_TOOLS: Record<string, string> = {
  "pdf.compress": "pdf_compress",
  "pdf.split": "pdf_split",
  "pdf.to_images": "pdf_convert",
  "pdf.from_images": "pdf_convert",
  "pdf.extract_text": "pdf_extract",
  image_editor: "image_tools",
};

export const toolForJob = (kind: string) => toolById(JOB_KIND_TOOLS[kind] ?? kind.split(".")[0]);

/** Compact groups shown on the left dark icon rail (categories merged cleanly into 7 items). */
export type RailGroupId = "home" | "download" | "video" | "image" | "text" | "pdf" | "system";

export interface RailGroupDefinition {
  id: RailGroupId;
  categories: CategoryId[];
  labelKey: string;
}

export const RAIL_GROUPS: RailGroupDefinition[] = [
  { id: "home", categories: [], labelKey: "nav.home" },
  { id: "download", categories: ["download"], labelKey: "categories.download" },
  { id: "video", categories: ["video", "gif"], labelKey: "nav.groups.video" },
  { id: "image", categories: ["image"], labelKey: "categories.image" },
  { id: "text", categories: ["text"], labelKey: "nav.groups.text" },
  { id: "pdf", categories: ["pdf"], labelKey: "categories.pdf" },
  { id: "system", categories: ["system", "generators"], labelKey: "categories.system" },
];

export const TOOL_RAIL_GROUPS = RAIL_GROUPS.filter((g) => g.id !== "home");

export function toolsInRailGroup(groupId: RailGroupId): ToolDefinition[] {
  const group = RAIL_GROUPS.find((g) => g.id === groupId);
  if (!group || group.categories.length === 0) return [];
  return TOOLS.filter((tool) => group.categories.includes(tool.category));
}

export function railGroupForRoute(route: string): RailGroupId {
  const tool = toolById(route);
  if (!tool) return "home";
  const match = RAIL_GROUPS.find((g) => g.categories.includes(tool.category));
  return match?.id ?? "home";
}
