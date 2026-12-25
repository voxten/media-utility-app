// Picker of playlist entries.

import { useRef } from "react";
import { Checkbox } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { UiButton } from "../../design/controls";
import { formatDuration } from "../../lib/format";
import { toggleEntries } from "./playlistSelection";
import { useDownloadForm } from "./store";
import type { ProbeResult } from "./types";

export function ProbeResultPanel({ probe }: { probe: ProbeResult }) {
  const { t } = useTranslation();
  const selectedEntries = useDownloadForm((s) => s.selectedEntries);
  const set = useDownloadForm((s) => s.set);
  const entries = probe.entries ?? [];
  const anchor = useRef<number | null>(null);
  const allSelected = entries.length > 0 && selectedEntries.length === entries.length;

  return (
    <section className="ui-dl-media">
      <div className="ui-dl-media-head">
        <div className="ui-dl-media-meta">
          <h2>{probe.title}</h2>
          <span className="ui-muted">{t("download.playlistBadge", { count: entries.length })}</span>
        </div>
        {entries.length > 0 && (
          <UiButton
            size="sm"
            variant="ghost"
            onClick={() => {
              anchor.current = null;
              set({ selectedEntries: allSelected ? [] : entries.map((_, i) => i) });
            }}
          >
            {allSelected ? t("download.selectNone") : t("download.selectAll")}
          </UiButton>
        )}
      </div>
      <div className="ui-dl-entries">
        {entries.map((entry, idx) => (
          <div key={entry.url + idx} className="ui-dl-entry">
            <Checkbox
              className="ui-dl-entry-check"
              checked={selectedEntries.includes(idx)}
              onChange={(e, d) => {
                const range = (e.nativeEvent as MouseEvent).shiftKey === true;
                set({ selectedEntries: toggleEntries(selectedEntries, idx, !!d.checked, anchor.current, range) });
                anchor.current = idx;
              }}
              label={{ className: "ui-truncate", children: entry.title || entry.url }}
            />
            {entry.duration != null && <span className="ui-dl-entry-time">{formatDuration(entry.duration)}</span>}
          </div>
        ))}
      </div>
    </section>
  );
}
