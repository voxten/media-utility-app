// Radio list of what the checked link offers: resolution or bitrate, container and size.

import { useMemo, useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { UiButton } from "../../design/controls";
import { formatName } from "../../lib/fileTypes";
import { formatBytes } from "../../lib/format";
import { downloadSize, formatSpec, mainFormats, sortFormats } from "./formats";
import type { Format, ProbeResult } from "./types";

function qualityLabel(format: Format, t: TFunction): string {
  if (format.kind === "auto") return t("download.batchFormat.best");
  if (format.kind === "audio") return format.abr ? `${Math.round(format.abr)} kbps` : t("download.audioOnly");
  return format.height ? `${format.height}p` : format.note || formatName(format.ext);
}

interface QualityListProps {
  formats: Format[];
  all: ProbeResult["formats"];
  value: string;
  onChange: (formatId: string) => void;
}

export function QualityList({ formats, all, value, onChange }: QualityListProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const sorted = useMemo(() => sortFormats(formats), [formats]);
  const main = useMemo(() => mainFormats(sorted, value), [sorted, value]);

  if (formats.length === 0) return <p className="ui-dl-note">{t("download.noFormats")}</p>;

  return (
    <div>
      <div className="ui-dl-quality" role="radiogroup" aria-label={t("download.colQuality")}>
        {(expanded ? sorted : main).map((format) => {
          const size = downloadSize(format, all);
          return (
            <label key={format.id} className={`ui-dl-quality-row${value === format.id ? " is-selected" : ""}`}>
              <input
                type="radio"
                name="download-quality"
                checked={value === format.id}
                onChange={() => onChange(format.id)}
              />
              <span className="ui-dl-quality-label">{qualityLabel(format, t)}</span>
              <span className="ui-dl-quality-spec">{formatSpec(format, formats, expanded)}</span>
              <span className="ui-dl-quality-size">{size ? formatBytes(size) : ""}</span>
            </label>
          );
        })}
      </div>
      {sorted.length > main.length && (
        <UiButton size="sm" variant="subtle" className="ui-dl-quality-more" onClick={() => setExpanded((v) => !v)}>
          {expanded ? t("download.fewerFormats") : t("download.allFormats")}
        </UiButton>
      )}
    </div>
  );
}
