// Real Media Studio group -> tool catalog for the clean Dual-Rail navigation.
// Plain PL/EN fields keep scripts/check-i18n.mjs completely unaffected.

export type GroupId = "home" | "download" | "video" | "image" | "text" | "pdf" | "system";

export type ToolId =
  | "download"
  | "instagram"
  | "media_convert"
  | "video_sync"
  | "video_to_gif"
  | "gif_editor"
  | "compressor"
  | "image_tools"
  | "converter"
  | "rembg"
  | "upscale"
  | "watermark"
  | "tts"
  | "transcribe"
  | "ocr"
  | "pdf"
  | "pdf_compress"
  | "pdf_split"
  | "pdf_convert"
  | "pdf_extract"
  | "duplicates"
  | "progress";

export interface CatalogTool {
  id: ToolId;
  labelPl: string;
  labelEn: string;
  hintPl: string;
  hintEn: string;
}

export interface CatalogGroup {
  id: GroupId;
  labelPl: string;
  labelEn: string;
  tools: CatalogTool[];
}

export const NAV_GROUPS: CatalogGroup[] = [
  {
    id: "home",
    labelPl: "Start",
    labelEn: "Home",
    tools: [],
  },
  {
    id: "download",
    labelPl: "Pobieranie",
    labelEn: "Download",
    tools: [
      {
        id: "download",
        labelPl: "Pobieranie wideo",
        labelEn: "Video Downloader",
        hintPl: "Pobieraj filmy i audio z YouTube, X i innych serwisów.",
        hintEn: "Download videos and audio from YouTube, X, and more.",
      },
      {
        id: "instagram",
        labelPl: "Pobieranie zdjęć",
        labelEn: "Photo Downloader",
        hintPl: "Zapisuj zdjęcia, karuzele i relacje z serwisów społecznościowych.",
        hintEn: "Save photos, carousels, and stories from social sites.",
      },
    ],
  },
  {
    id: "video",
    labelPl: "Wideo i GIF",
    labelEn: "Video & GIF",
    tools: [
      {
        id: "media_convert",
        labelPl: "Konwerter wideo i audio",
        labelEn: "Video & Audio Converter",
        hintPl: "Zmień format, rozdzielczość, kodek albo przytnij klip.",
        hintEn: "Change format, resolution, codec, or trim a clip.",
      },
      {
        id: "video_sync",
        labelPl: "Synchronizacja audio-wideo",
        labelEn: "Audio-Video Sync",
        hintPl: "Dopasuj rozjechane ścieżki dźwiękowe do obrazu.",
        hintEn: "Align drifted audio tracks with video.",
      },
      {
        id: "video_to_gif",
        labelPl: "Wideo do GIF",
        labelEn: "Video to GIF",
        hintPl: "Zamień fragment filmu w animowany GIF, WebP lub APNG.",
        hintEn: "Turn a video clip into an animated GIF, WebP, or APNG.",
      },
      {
        id: "gif_editor",
        labelPl: "Edytor GIF",
        labelEn: "GIF Editor",
        hintPl: "Optymalizuj, kadruj, przyspieszaj i odwracaj animacje.",
        hintEn: "Optimize, crop, speed up, and reverse animations.",
      },
    ],
  },
  {
    id: "image",
    labelPl: "Obrazy",
    labelEn: "Images",
    tools: [
      {
        id: "compressor",
        labelPl: "Kompresor obrazów",
        labelEn: "Image Compressor",
        hintPl: "Zmniejszaj rozmiar plików PNG, JPEG i WebP z podglądem na żywo.",
        hintEn: "Shrink PNG, JPEG, and WebP files with live preview.",
      },
      {
        id: "image_tools",
        labelPl: "Narzędzia obrazu",
        labelEn: "Image Tools",
        hintPl: "Zmieniaj rozmiar, kadruj, obracaj i odbijaj zdjęcia.",
        hintEn: "Resize, crop, rotate, and flip photos.",
      },
      {
        id: "converter",
        labelPl: "Konwerter obrazów",
        labelEn: "Image Converter",
        hintPl: "Konwertuj całe foldery obrazów między formatami.",
        hintEn: "Batch convert image folders between formats.",
      },
      {
        id: "rembg",
        labelPl: "Usuwanie tła AI",
        labelEn: "AI Background Removal",
        hintPl: "Usuwaj tło z precyzyjnym wycinaniem krawędzi.",
        hintEn: "Remove backgrounds with crisp edge detection.",
      },
      {
        id: "upscale",
        labelPl: "Skalowanie obrazów AI",
        labelEn: "AI Image Upscaler",
        hintPl: "Zwiększaj rozdzielczość zdjęć 2x lub 4x.",
        hintEn: "Upscale photos and artwork 2x or 4x.",
      },
      {
        id: "watermark",
        labelPl: "Usuwanie znaku wodnego",
        labelEn: "Watermark Removal",
        hintPl: "Zamaluj znak wodny i usuń go algorytmem lub AI.",
        hintEn: "Paint over watermarks and remove them cleanly.",
      },
    ],
  },
  {
    id: "text",
    labelPl: "Tekst i audio",
    labelEn: "Text & Audio",
    tools: [
      {
        id: "tts",
        labelPl: "Tekst na mowę",
        labelEn: "Text to Speech",
        hintPl: "Zamieniaj tekst w nagranie głosowe w wielu językach.",
        hintEn: "Turn text into natural speech in multiple languages.",
      },
      {
        id: "transcribe",
        labelPl: "Transkrypcja",
        labelEn: "Transcription",
        hintPl: "Zamieniaj mowę z filmów i nagrań na napisy lub tekst.",
        hintEn: "Convert speech from video and audio to subtitles or text.",
      },
      {
        id: "ocr",
        labelPl: "Tekst z obrazu (OCR)",
        labelEn: "Image OCR",
        hintPl: "Odczytuj tekst ze zrzutów ekranu, zdjęć i skanów PDF.",
        hintEn: "Extract text from screenshots, photos, and scanned PDFs.",
      },
    ],
  },
  {
    id: "pdf",
    labelPl: "PDF",
    labelEn: "PDF",
    tools: [
      {
        id: "pdf",
        labelPl: "Łączenie PDF",
        labelEn: "Merge PDF",
        hintPl: "Układaj i łącz strony z wielu plików PDF w jeden dokument.",
        hintEn: "Arrange and combine pages from multiple PDFs.",
      },
      {
        id: "pdf_compress",
        labelPl: "Kompresor PDF",
        labelEn: "Compress PDF",
        hintPl: "Zmniejszaj rozmiar plików PDF poprzez optymalizację grafik.",
        hintEn: "Reduce PDF file size by optimizing embedded images.",
      },
      {
        id: "pdf_split",
        labelPl: "Podział PDF",
        labelEn: "Split PDF",
        hintPl: "Podziel dokument na pojedyncze strony lub grupy stron.",
        hintEn: "Split a document into single pages or custom ranges.",
      },
      {
        id: "pdf_convert",
        labelPl: "PDF ↔ obrazy",
        labelEn: "PDF ↔ Images",
        hintPl: "Konwertuj strony PDF na obrazy lub twórz PDF ze zdjęć.",
        hintEn: "Convert PDF pages to images or build a PDF from photos.",
      },
      {
        id: "pdf_extract",
        labelPl: "Ekstrakcja tekstu PDF",
        labelEn: "Extract PDF Text",
        hintPl: "Wyciągaj tekst z dokumentów PDF do plików .txt.",
        hintEn: "Extract text from PDF documents into .txt files.",
      },
    ],
  },
  {
    id: "system",
    labelPl: "System",
    labelEn: "System",
    tools: [
      {
        id: "duplicates",
        labelPl: "Wyszukiwarka duplikatów",
        labelEn: "Duplicate Finder",
        hintPl: "Znajdź podobne zdjęcia i filmy w wybranych folderach.",
        hintEn: "Find similar photos and videos across folders.",
      },
      {
        id: "progress",
        labelPl: "Generator postępu",
        labelEn: "Progress Generator",
        hintPl: "Twórz grafiki z paskami postępu projektu.",
        hintEn: "Create clean progress bar graphics for projects.",
      },
    ],
  },
];

export const TOOL_GROUPS = NAV_GROUPS.filter((g) => g.id !== "home");

export const ALL_TOOLS: CatalogTool[] = NAV_GROUPS.flatMap((g) => g.tools);

export const RECENT_TOOL_IDS: ToolId[] = ["compressor", "download", "media_convert", "tts"];

export function groupForTool(toolId: ToolId): GroupId {
  for (const group of NAV_GROUPS) {
    if (group.tools.some((tool) => tool.id === toolId)) return group.id;
  }
  return "home";
}

export function findTool(toolId: ToolId): CatalogTool | undefined {
  return ALL_TOOLS.find((tool) => tool.id === toolId);
}

export function groupLabel(group: CatalogGroup, isPl: boolean): string {
  return isPl ? group.labelPl : group.labelEn;
}

export function toolLabel(tool: CatalogTool, isPl: boolean): string {
  return isPl ? tool.labelPl : tool.labelEn;
}

export function toolHint(tool: CatalogTool, isPl: boolean): string {
  return isPl ? tool.hintPl : tool.hintEn;
}
