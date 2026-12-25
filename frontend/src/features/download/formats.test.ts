import { describe, expect, it } from "vitest";
import { codecName, downloadSize, exampleFileName, formatSpec, mainFormats, outputExt, sortFormats } from "./formats";
import { probedForm } from "./store";
import type { Format, ProbeResult } from "./types";

const format = (fields: Partial<Format>): Format => ({
  id: "x", kind: "video", ext: "mp4", height: null, fps: null, vcodec: "avc1.64", acodec: "none", filesize: null, note: "", ...fields,
});

const auto = format({ id: "best", kind: "auto", vcodec: "auto", acodec: "auto" });
const video = [
  auto,
  format({ id: "1080webm", ext: "webm", height: 1080, vcodec: "vp9", filesize: 90 }),
  format({ id: "2160", ext: "webm", height: 2160, fps: 60, vcodec: "av01.0", filesize: 80 }),
  format({ id: "1080", height: 1080, filesize: 70 }),
  format({ id: "720", height: 720, filesize: 40 }),
];
const audio = [
  format({ id: "251", kind: "audio", ext: "webm", abr: 160.4, vcodec: "none", acodec: "opus", filesize: 12 }),
  format({ id: "251-drc", kind: "audio", ext: "webm", abr: 160.1, vcodec: "none", acodec: "opus", filesize: 12 }),
];
const formats = { video, audio, muxed: [auto] };

describe("quality list", () => {
  it("goes from the best resolution down, one row for each", () => {
    expect(mainFormats(sortFormats(video), "best").map((f) => f.id)).toEqual(["best", "2160", "1080", "720"]);
    expect(mainFormats(sortFormats(audio), "").map((f) => f.id)).toEqual(["251"]);
  });

  it("keeps the selected variant and formats of a site that reports no resolutions", () => {
    expect(mainFormats(sortFormats(video), "1080webm").map((f) => f.id)).toContain("1080webm");
    const plain = [auto, format({ id: "a", note: "hd" }), format({ id: "b", note: "sd" })];
    expect(mainFormats(sortFormats(plain), "best").map((f) => f.id)).toEqual(["best", "a", "b"]);
  });

  it("describes a choice and counts the sound it is downloaded with", () => {
    expect(formatSpec(auto, video, false)).toBe("2160p, 60 fps, MP4");
    expect(formatSpec(video[1], video, true)).toBe("WebM, VP9");
    expect(downloadSize(video[4], formats)).toBe(52);
    expect(downloadSize(audio[0], formats)).toBe(12);
    expect(downloadSize(auto, formats)).toBeNull();
    expect(codecName("hev1.1.6")).toBe("H.265");
  });
});

describe("file name example", () => {
  it("fills the template the way the file is saved", () => {
    const media = { title: "A/B: test?", id: "abc", ext: outputExt("audio", "aac") };
    expect(exampleFileName("{title} [{id}].{ext}", media)).toBe("A⧸B： test？ [abc].m4a");
    expect(outputExt("video", "mp3")).toBe("mp4");
  });
});

describe("choices made before the link was checked", () => {
  const result = { formats } as unknown as ProbeResult;

  it("selects audio, or the best video within the maximum quality", () => {
    expect(probedForm(result, null, { batchMode: "audio", maxHeight: 0 })).toMatchObject({ mode: "audio", formatId: "251" });
    expect(probedForm(result, null, { batchMode: "video", maxHeight: 1080 })).toMatchObject({ mode: "video", formatId: "1080" });
    expect(probedForm(result, null, { batchMode: "video", maxHeight: 480 })).toMatchObject({ mode: "video", formatId: "best" });
  });
});
