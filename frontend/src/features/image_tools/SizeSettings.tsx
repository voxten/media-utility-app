// The size of the finished picture: two fields, or a ready size that fills them in.

import { useTranslation } from "react-i18next";
import { SettingsGroup, SettingsRow } from "../../components/SettingsPanel";
import { UiButton, UiSelect } from "../../design/controls";
import { LinkIcon, UnlinkIcon } from "../../design/icons";
import { croppedSize, withLock, withoutResize, withResolution, withScale, withSide, type Size } from "./operations";
import type { ImageOperations } from "./types";

const SCALE_PERCENTS = [25, 50, 75, 200];

interface SizeSettingsProps {
  ops: ImageOperations;
  /** Size of the file. */
  size: Size;
  onChange: (updater: (prev: ImageOperations) => ImageOperations) => void;
}

export function SizeSettings({ ops, size, onChange }: SizeSettingsProps) {
  const { t } = useTranslation();
  const own = croppedSize(ops, size);
  const width = (ops.resizeActive && ops.targetWidth) || own.width;
  const height = (ops.resizeActive && ops.targetHeight) || own.height;

  const readySizes = [
    { value: "own", label: t("imageTools.presetOriginal") },
    ...SCALE_PERCENTS.map((percent) => ({ value: String(percent), label: `${percent}%` })),
    { value: "1920x1080", label: t("imageTools.presetFullHd") },
    { value: "3840x2160", label: t("imageTools.preset4k") },
    { value: "1080x1080", label: t("imageTools.presetSquare") },
    { value: "1080x1920", label: t("imageTools.presetStory") },
    { value: "1600x1200", label: t("imageTools.presetClassic") },
  ];
  const chosen = !ops.resizeActive ? "own" : ops.scalePercent ? String(ops.scalePercent) : `${width}x${height}`;
  const pick = (value: string) =>
    onChange((prev) => {
      if (value === "own") return withoutResize(prev);
      const [w, h] = value.split("x").map(Number);
      return h ? withResolution(prev, size, { width: w, height: h }) : withScale(prev, size, w);
    });

  const field = (side: "width" | "height", value: number) => (
    <input
      type="number"
      className="ui-input"
      aria-label={t(`imageTools.${side}`)}
      title={t(`imageTools.${side}`)}
      min={1}
      value={String(value)}
      onChange={(e) => onChange((prev) => withSide(prev, size, side, Math.max(1, Number(e.target.value) || 1)))}
    />
  );
  const lockLabel = t("imageTools.lockAspect");

  return (
    <SettingsGroup title={t("imageTools.size")}>
      <div className="ui-dims">
        {field("width", width)}
        <UiButton
          size="sm"
          variant="subtle"
          iconOnly
          className={ops.lockAspect ? "ui-dims-lock is-active" : "ui-dims-lock"}
          title={lockLabel}
          aria-label={lockLabel}
          aria-pressed={ops.lockAspect}
          onClick={() => onChange((prev) => withLock(prev, !prev.lockAspect))}
        >
          {ops.lockAspect ? <LinkIcon size={15} /> : <UnlinkIcon size={15} />}
        </UiButton>
        {field("height", height)}
        <span className="ui-muted">px</span>
      </div>
      <SettingsRow label={t("imageTools.presets")}>
        <UiSelect
          options={readySizes}
          value={readySizes.some(({ value }) => value === chosen) ? chosen : undefined}
          placeholder={t("imageTools.presetOwn")}
          ariaLabel={t("imageTools.presets")}
          onChange={pick}
        />
      </SettingsRow>
      {ops.resizeActive && (
        <SettingsRow label={t("imageTools.filter")} hint={t("imageTools.filterHint")}>
          <UiSelect
            options={[
              { value: "lanczos", label: t("imageTools.filterLanczos") },
              { value: "bicubic", label: t("imageTools.filterBicubic") },
              { value: "bilinear", label: t("imageTools.filterBilinear") },
              { value: "nearest", label: t("imageTools.filterNearest") },
            ]}
            value={ops.filter}
            ariaLabel={t("imageTools.filter")}
            onChange={(filter) => onChange((prev) => ({ ...prev, filter }))}
          />
        </SettingsRow>
      )}
    </SettingsGroup>
  );
}
