// The size of the finished file and what decides about it: format and compression.

import { useTranslation } from "react-i18next";
import { SettingsGroup, SettingsNumber, SettingsRow } from "../../components/SettingsPanel";
import { UiSegmented, UiSelect, UiSlider } from "../../design/controls";
import { IMAGE_OUTPUT_FORMATS, imageFormatLabel } from "../../lib/fileTypes";
import { formatBytes } from "../../lib/format";
import { currentMode, modesFor, withMode, type AnyMode, type Compression } from "./compression";

const MODE_LABELS: Record<AnyMode, string> = {
  quality: "imageTools.quality",
  target: "imageTools.modeTarget",
  lossless: "imageTools.modeLossless",
  colors: "imageTools.modeColors",
};

interface CompressionSettingsProps {
  value: Compression;
  /** Format the open file will be saved in. */
  format: string;
  /** Size of the finished file; undefined while it is being worked out. */
  result?: { outBytes: number; savedPercent: number };
  onChange: (patch: Partial<Compression>) => void;
}

export function CompressionSettings({ value, format, result, onChange }: CompressionSettingsProps) {
  const { t } = useTranslation();
  const modes = modesFor(format);
  const mode = currentMode(value, format);

  return (
    <SettingsGroup
      title={t("imageTools.file")}
      actions={
        <div className="ui-set-result">
          {!!result && result.savedPercent > 0 && <span className="ui-sage">−{Math.round(result.savedPercent)}%</span>}
          <strong>{result ? formatBytes(result.outBytes) : "…"}</strong>
        </div>
      }
    >
      <SettingsRow label={t("common.format")}>
        <UiSelect
          options={IMAGE_OUTPUT_FORMATS.map((f) => ({ value: f, label: imageFormatLabel(t, f) }))}
          value={value.format}
          ariaLabel={t("common.outputFormat")}
          onChange={(next) => onChange({ format: next })}
        />
      </SettingsRow>
      {modes.length > 0 && (
        <UiSegmented<AnyMode>
          value={mode}
          onChange={(next) => onChange(withMode(value, format, next))}
          options={modes.map((m) => ({ value: m, label: t(MODE_LABELS[m]) }))}
          ariaLabel={t("imageTools.compression")}
        />
      )}
      {mode === "quality" && modes.length > 0 && (
        <UiSlider
          label={t("imageTools.quality")}
          value={value.quality}
          min={1}
          max={100}
          format={(v) => `${v}%`}
          onChange={(quality) => onChange({ quality })}
        />
      )}
      {mode === "target" && (
        <SettingsNumber
          label={t("imageTools.targetSize")}
          unit="KB"
          min={1}
          value={value.targetKb}
          onChange={(targetKb) => onChange({ targetKb })}
        />
      )}
    </SettingsGroup>
  );
}
