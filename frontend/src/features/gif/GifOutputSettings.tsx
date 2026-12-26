import { useTranslation } from "react-i18next";
import { ModelInstall } from "../../components/ModelBanner";
import { SettingsGroup, SettingsNumber, SettingsRow, SettingsSwitch } from "../../components/SettingsPanel";
import { UiSelect, UiSlider } from "../../design/controls";
import { formatOptions } from "../../lib/fileTypes";
import { formatBytes } from "../../lib/format";
import type { GifOutput } from "./useGifOutput";

const MB = 1024 * 1024;
const SIZE_PRESETS = [256 * 1024, MB, 5 * MB, 8 * MB, 10 * MB, 25 * MB];
const PLAYS = [0, 1, 2, 3, 5];

interface GifOutputSettingsProps {
  output: GifOutput;
  onGifsicleInstalled: () => void;
}

export function GifOutputSettings({ output, onGifsicleInstalled }: GifOutputSettingsProps) {
  const { t } = useTranslation();
  const { output: value, update, canLimitSize, gifsicle, formats } = output;
  const isGif = value.format === "gif";
  const custom = value.targetBytes > 0 && !SIZE_PRESETS.includes(value.targetBytes);

  const sizeOptions = [
    { value: "0", label: t("gif.output.noLimit") },
    ...SIZE_PRESETS.map((bytes) => ({ value: String(bytes), label: formatBytes(bytes, 0) })),
    { value: "custom", label: t("gif.output.customSize") },
  ];

  return (
    <SettingsGroup title={t("gif.output.title")}>
      <SettingsRow label={t("common.format")}>
        <UiSelect
          options={formatOptions(formats)}
          value={value.format}
          ariaLabel={t("common.format")}
          onChange={(format) => update({ format })}
        />
      </SettingsRow>
      {value.format !== "mp4" && (
        <SettingsRow label={t("gif.output.plays")}>
          <UiSelect
            options={PLAYS.map((plays) => ({
              value: String(plays),
              label: plays === 0 ? t("gif.output.forever") : t("gif.output.playsCount", { count: plays }),
            }))}
            value={String(value.plays)}
            ariaLabel={t("gif.output.plays")}
            onChange={(plays) => update({ plays: Number(plays) })}
          />
        </SettingsRow>
      )}
      {isGif && (
        <>
          <UiSlider
            label={t("gif.output.colors")}
            value={value.colors}
            min={8}
            max={256}
            step={8}
            onChange={(colors) => update({ colors })}
          />
          <SettingsSwitch
            label={t("gif.output.dither")}
            hint={t("gif.output.ditherHint")}
            checked={value.dither}
            onChange={(dither) => update({ dither })}
          />
        </>
      )}
      {!isGif && value.format !== "apng" && (
        <UiSlider
          label={t("gif.output.quality")}
          value={value.quality}
          min={20}
          max={100}
          format={(v) => `${v}%`}
          onChange={(quality) => update({ quality })}
        />
      )}
      {isGif && !gifsicle ? (
        <ModelInstall
          depId="gifsicle"
          label={t("gif.gifsicle.title")}
          installLabel={t("gif.gifsicle.install")}
          readyMessage={t("gif.gifsicle.ready")}
          onInstalled={onGifsicleInstalled}
        />
      ) : (
        <>
          {isGif && (
            <UiSlider
              label={t("gif.output.lossy")}
              value={value.lossy}
              min={0}
              max={200}
              step={10}
              onChange={(lossy) => update({ lossy })}
            />
          )}
          {canLimitSize && (
            <SettingsRow label={t("gif.output.sizeLimit")}>
              <UiSelect
                options={sizeOptions}
                value={custom ? "custom" : String(value.targetBytes)}
                ariaLabel={t("gif.output.sizeLimit")}
                onChange={(choice) => update({ targetBytes: choice === "custom" ? 2 * MB : Number(choice) })}
              />
            </SettingsRow>
          )}
          {canLimitSize && custom && (
            <SettingsNumber
              label={t("gif.output.maxSize")}
              unit="MB"
              min={0.05}
              step={0.5}
              value={Math.round((value.targetBytes / MB) * 100) / 100}
              onChange={(next) => update({ targetBytes: Math.max(1, Math.round(Number(next) * MB)) })}
            />
          )}
        </>
      )}
    </SettingsGroup>
  );
}
