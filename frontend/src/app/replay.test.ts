import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TEMPLATE, probedForm, useDownloadForm } from "../features/download/store";
import type { ProbeResult } from "../features/download/types";
import { compileOps } from "../features/image_tools/operations";
import { useImageToolsForm } from "../features/image_tools/store";
import { useMediaConvertForm } from "../features/media_convert/store";
import { usePdfMergeForm } from "../features/pdf/store";
import { api } from "../lib/bridge";
import { useSettings } from "../stores/settings";
import { openWithSettings, replayTool } from "./replay";

const images = useImageToolsForm.getState();
const media = useMediaConvertForm.getState();
const download = useDownloadForm.getState();
const merge = usePdfMergeForm.getState();

beforeEach(() => {
  useImageToolsForm.setState(images, true);
  useMediaConvertForm.setState(media, true);
  useDownloadForm.setState(download, true);
  usePdfMergeForm.setState(merge, true);
  window.location.hash = "";
});

afterEach(() => vi.restoreAllMocks());

describe("open with these settings", () => {
  it("fills the image tools with the files, their edits and the compression", async () => {
    vi.spyOn(api.image_editor, "sizes").mockResolvedValue([{ width: 400, height: 300 }]);
    await openWithSettings({
      method: "image_editor.start",
      args: [
        {
          files: ["C:\\a.png", "C:\\b.png"],
          outputDir: "C:\\out",
          operations: { "C:\\b.png": { rotate: 90, flip_h: true, resize: { percent: 50, filter: "nearest" } } },
          format: "jpeg",
          mode: "target",
          pngMode: "target",
          quality: 55,
          targetKb: 200,
        },
      ],
    });
    const form = useImageToolsForm.getState();
    expect(form).toMatchObject({
      files: ["C:\\a.png", "C:\\b.png"],
      outputDir: "C:\\out",
      format: "jpeg",
      mode: "target",
      quality: 55,
      targetKb: "200",
    });
    expect(form.opsByFile["C:\\a.png"]).toBeUndefined();
    expect(compileOps(form.opsByFile["C:\\b.png"], 400, 300)).toEqual({
      rotate: 90,
      flip_h: true,
      resize: { percent: 50, filter: "nearest" },
    });
    expect(window.location.hash).toBe("#/image_tools");
  });

  it("ignores image settings the form does not know", async () => {
    await openWithSettings({
      method: "image_editor.start",
      args: [{ files: ["C:\\a.png"], outputDir: "C:\\out", format: "raw", mode: "smart", quality: "high" }],
    });
    expect(useImageToolsForm.getState()).toMatchObject({ format: "original", mode: "quality", pngMode: "lossless", quality: 80 });
  });

  it("puts a trim and a target size back into the video converter", async () => {
    await openWithSettings({
      method: "media_convert.start",
      args: [{ paths: ["C:\\clip.mkv"], outputDir: "C:\\out", format: "mp4", codec: "hevc", copy: false, quality: "small", targetMb: 25, height: 720, mute: false, audioKbps: 128, normalize: true, start: 2, end: 9 }],
    });
    expect(useMediaConvertForm.getState()).toMatchObject({
      files: ["C:\\clip.mkv"],
      codec: "hevc",
      sizeMode: "size",
      targetMb: 25,
      height: "720",
      audioKbps: "128",
      normalize: true,
      range: { start: 2, end: 9 },
    });
  });

  it("lists a queue's links again", async () => {
    await openWithSettings({
      method: "download.batch",
      args: [{ urls: ["https://youtu.be/a", "https://youtu.be/b"], outdir: "C:\\dl", mode: "audio", audioCodec: "opus", maxHeight: 0 }],
    });
    expect(useDownloadForm.getState()).toMatchObject({
      tab: "batch",
      batchText: "https://youtu.be/a\nhttps://youtu.be/b",
      batchMode: "audio",
      audioCodec: "opus",
      outdir: "C:\\dl",
    });
    expect(window.location.hash).toBe("#/download");
  });

  it("brings back a single download's subtitles, format and part once the link is checked", async () => {
    const update = vi.spyOn(useSettings.getState(), "update").mockResolvedValue();
    await openWithSettings({
      method: "download.start",
      args: [{ url: "https://youtu.be/a", formatId: "251", mode: "audio", outdir: "C:\\dl", subtitles: { mode: "site", languages: ["pl"] }, section: { start: 5, end: 65 } }],
    });
    expect(update).toHaveBeenCalledWith({ downloadSubtitles: "site" });
    const form = useDownloadForm.getState();
    expect(form).toMatchObject({ tab: "single", url: "https://youtu.be/a", autoProbe: true, restore: { mode: "audio", formatId: "251" } });

    const format = (id: string) => ({ id }) as ProbeResult["formats"]["video"][number];
    const result = { formats: { video: [format("137")], audio: [format("140"), format("251")], muxed: [] } } as unknown as ProbeResult;
    expect(probedForm(result, form.restore)).toMatchObject({ mode: "audio", formatId: "251", clip: true, clipStart: form.restore?.clipStart, restore: null });
    expect(probedForm(result, { mode: "audio", formatId: "gone", clipStart: "", clipEnd: "" })).toMatchObject({ mode: "audio", formatId: "140", clip: false });
    expect(probedForm(result, { mode: "muxed", formatId: "18", clipStart: "", clipEnd: "" })).toMatchObject({ mode: "video", formatId: "137" });
    expect(probedForm(result, null)).toMatchObject({ mode: "video", formatId: "137", clip: false });
  });

  it("keeps a chosen file name template but not the old default that gave same-titled posts one name", async () => {
    const start = (template: string) =>
      openWithSettings({ method: "download.start", args: [{ url: "https://x.com/a/status/1", formatId: "", outdir: "C:\\dl", template }] });
    await start("{id}.{ext}");
    expect(useDownloadForm.getState().template).toBe("{id}.{ext}");
    useDownloadForm.setState({ template: DEFAULT_TEMPLATE });
    await start("{title}.{ext}");
    expect(useDownloadForm.getState().template).toBe(DEFAULT_TEMPLATE);
  });

  it("asks the merge page to read the pages again in their order", async () => {
    await openWithSettings({
      method: "pdf.merge",
      args: [[{ file: "C:\\b.pdf", page: 2, rotation: 90 }, { file: "C:\\a.pdf", page: 0, rotation: 0 }], "C:\\out\\joined.pdf"],
    });
    expect(usePdfMergeForm.getState()).toMatchObject({
      pages: [],
      outputDir: "C:\\out",
      outputName: "joined",
      restore: [{ file: "C:\\b.pdf", page: 2, rotation: 90 }, { file: "C:\\a.pdf", page: 0, rotation: 0 }],
    });
  });

  it("knows which saved calls a form can take", () => {
    expect(replayTool({ method: "pdf.split", args: [] })).toBe("pdf_split");
    expect(replayTool({ method: "image_editor.start", args: [] })).toBe("image_tools");
    expect(replayTool({ method: "system.restart", args: [] })).toBeNull();
    expect(replayTool(undefined)).toBeNull();
  });
});
