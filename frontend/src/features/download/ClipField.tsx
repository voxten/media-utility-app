// Downloads only part of a single video.

import { useTranslation } from "react-i18next";
import { UiSelect, UiSwitchControl } from "../../design/controls";
import { formatDuration, parseTime } from "../../lib/format";
import { useDownloadForm } from "./store";
import type { ProbeResult } from "./types";

/** The range to send, or null for the whole video (switch off or an empty range). */
export function clipSection(clip: boolean, start: string, end: string, duration: number | null) {
  if (!clip) return null;
  const from = parseTime(start) ?? 0;
  const to = parseTime(end) ?? duration ?? 0;
  return to > from ? { start: from, end: to } : null;
}

export function ClipField({ probe }: { probe: ProbeResult | null }) {
  const { t } = useTranslation();
  const { clip, clipStart, clipEnd, set } = useDownloadForm();
  const chapters = probe?.chapters ?? [];
  const duration = probe?.duration ?? 0;
  const invalid = clip && (parseTime(clipStart || "0") == null || (clipEnd !== "" && parseTime(clipEnd) == null));
  const chapterIndex = chapters.findIndex(
    (c) => parseTime(clipStart) === Math.round(c.start) && parseTime(clipEnd) === Math.round(c.end),
  );

  return (
    <div className="ui-inspector-group">
      <div className="ui-inspector-row">
        <label htmlFor="dl-opt-clip" className="ui-inspector-label">
          {t("download.optClipShort")}
        </label>
        <div className="ui-inspector-control">
          <UiSwitchControl
            id="dl-opt-clip"
            checked={clip}
            ariaLabel={t("download.clip.title")}
            onChange={(checked) => set({ clip: checked })}
          />
        </div>
      </div>
      {clip && (
        <div className="ui-inspector-sub">
          {chapters.length > 0 && (
            <UiSelect
              className="is-block"
              searchable={chapters.length > 8}
              ariaLabel={t("download.clip.chapter")}
              placeholder={t("download.clip.pickChapter")}
              options={chapters.map((c, i) => ({ value: String(i), label: `${formatDuration(c.start)} ${c.title}` }))}
              value={chapterIndex >= 0 ? String(chapterIndex) : null}
              onChange={(value) => {
                const chapter = chapters[Number(value)];
                set({ clipStart: formatDuration(chapter.start), clipEnd: formatDuration(chapter.end) });
              }}
            />
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div className="ui-row" style={{ gap: 6 }}>
              <span className="ui-dim" style={{ fontSize: 11.5, flexShrink: 0 }}>{t("download.clip.start")}</span>
              <input
                className={`ui-input ui-input-mono${invalid ? " is-invalid" : ""}`}
                style={{ height: 30 }}
                value={clipStart}
                placeholder="0:00"
                onChange={(e) => set({ clipStart: e.target.value })}
              />
            </div>
            <div className="ui-row" style={{ gap: 6 }}>
              <span className="ui-dim" style={{ fontSize: 11.5, flexShrink: 0 }}>{t("download.clip.end")}</span>
              <input
                className={`ui-input ui-input-mono${invalid ? " is-invalid" : ""}`}
                style={{ height: 30 }}
                value={clipEnd}
                placeholder={duration ? formatDuration(duration) : "0:00"}
                onChange={(e) => set({ clipEnd: e.target.value })}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
