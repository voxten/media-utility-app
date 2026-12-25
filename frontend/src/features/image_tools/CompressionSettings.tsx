// The size of the finished file and what decides about it: format and compression.

import { useTranslation } from "react-i18next";
import { SettingsGroup, SettingsNumber, SettingsRow } from "../../components/SettingsPanel";
import { UiPillGroup, UiSegmented, UiSelect, UiSlider } from "../../design/controls";
import { IMAGE_OUTPUT_FORMATS, imageFormatLabel } from "../../lib/fileTypes";
import { formatBytes } from "../../lib/format";
import { currentMode, modesFor, withMode, type AnyMode, type Compression } from "./compression";

const TARGET_PRESETS_KB = [200, 500, 1000, 2000];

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
  originalBytes: number;
  /** Size of the finished file; undefined while it is being worked out. */
  result?: { outBytes: number; savedPercent: number };
  onChange: (patch: Partial<Compression>) => void;
}

export function CompressionSettings({ value, format, originalBytes, result, onChange }: CompressionSettingsProps) {
  const { t } = useTranslation();
  const modes = modesFor(format);
  const mode = currentMode(value, format);

  return (
    <SettingsGroup title={t("imageTools.fileSize")}>
      <div className="ui-set-result">
        <strong>{result ? formatBytes(result.outBytes) : "…"}</strong>
        <span className="ui-muted">{t("imageTools.sizeOf", { size: formatBytes(originalBytes) })}</span>
        {!!result && result.savedPercent > 0 && <span className="ui-sage">−{result.savedPercent}%</span>}
      </div>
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
        <>
          <SettingsNumber
            label={t("imageTools.targetSize")}
            unit="KB"
            min={1}
            value={value.targetKb}
            onChange={(targetKb) => onChange({ targetKb })}
          />
          <UiPillGroup
            size="sm"
            value={value.targetKb}
            onChange={(targetKb) => onChange({ targetKb })}
            options={TARGET_PRESETS_KB.map((kb) => ({
              value: String(kb),
              label: kb >= 1000 ? `${kb / 1000} MB` : `${kb} KB`,
            }))}
          />
        </>
      )}
    </SettingsGroup>
  );
}
