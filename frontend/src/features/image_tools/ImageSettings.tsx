// Edits of the current image: crop proportions, size, rotation and flips.

import {
  ArrowRotateClockwise20Regular,
  ArrowRotateCounterclockwise20Regular,
  FlipHorizontal20Regular,
  FlipVertical20Regular,
  Link16Regular,
  LinkDismiss16Regular,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { SettingsGroup, SettingsRow } from "../../components/SettingsPanel";
import { UiButton, UiPillGroup, UiSelect } from "../../design/controls";
import type { ImageOperations } from "./types";

const SCALE_PERCENTS = [25, 50, 75, 100, 200];

const RESOLUTIONS: Record<string, [number, number]> = {
  fhd: [1920, 1080],
  "4k": [3840, 2160],
  square: [1080, 1080],
  story: [1080, 1920],
  classic: [1600, 1200],
};

interface ImageSettingsProps {
  ops: ImageOperations;
  naturalWidth: number;
  naturalHeight: number;
  cropping: boolean;
  onOpsChange: (updater: (prev: ImageOperations) => ImageOperations) => void;
  onCropStart: () => void;
  onCropPresetChange: (preset: string) => void;
}

export function ImageSettings({
  ops,
  naturalWidth,
  naturalHeight,
  cropping,
  onOpsChange,
  onCropStart,
  onCropPresetChange,
}: ImageSettingsProps) {
  const { t } = useTranslation();
  const width = ops.targetWidth ?? naturalWidth;
  const height = ops.targetHeight ?? naturalHeight;

  const setWidth = (value: number) =>
    onOpsChange((prev) => ({
      ...prev,
      resizeActive: true,
      scalePercent: undefined,
      targetWidth: value,
      targetHeight: prev.lockAspect && prev.aspectRatio ? Math.max(1, Math.round(value / prev.aspectRatio)) : prev.targetHeight,
    }));

  const setHeight = (value: number) =>
    onOpsChange((prev) => ({
      ...prev,
      resizeActive: true,
      scalePercent: undefined,
      targetHeight: value,
      targetWidth: prev.lockAspect && prev.aspectRatio ? Math.max(1, Math.round(value * prev.aspectRatio)) : prev.targetWidth,
    }));

  const setScale = (percent: number) =>
    onOpsChange((prev) => ({
      ...prev,
      resizeActive: true,
      scalePercent: percent,
      targetWidth: Math.max(1, Math.round((naturalWidth * percent) / 100)),
      targetHeight: Math.max(1, Math.round((naturalHeight * percent) / 100)),
      aspectRatio: naturalWidth / naturalHeight,
    }));

  const setResolution = (key: string) => {
    const [w, h] = RESOLUTIONS[key];
    onOpsChange((prev) => ({
      ...prev,
      resizeActive: true,
      scalePercent: undefined,
      targetWidth: w,
      targetHeight: h,
      aspectRatio: w / h,
    }));
  };

  const toggleLock = () =>
    onOpsChange((prev) => ({
      ...prev,
      lockAspect: !prev.lockAspect,
      aspectRatio:
        !prev.lockAspect && prev.targetHeight ? (prev.targetWidth || naturalWidth) / prev.targetHeight : prev.aspectRatio,
    }));

  const turns = [
    {
      label: t("imageTools.rotateLeft"),
      icon: <ArrowRotateCounterclockwise20Regular />,
      on: false,
      apply: (prev: ImageOperations) => ({ ...prev, rotation: (prev.rotation + 270) % 360 }),
    },
    {
      label: t("imageTools.rotateRight"),
      icon: <ArrowRotateClockwise20Regular />,
      on: false,
      apply: (prev: ImageOperations) => ({ ...prev, rotation: (prev.rotation + 90) % 360 }),
    },
    {
      label: t("imageTools.flipH"),
      icon: <FlipHorizontal20Regular />,
      on: ops.flipH,
      apply: (prev: ImageOperations) => ({ ...prev, flipH: !prev.flipH }),
    },
    {
      label: t("imageTools.flipV"),
      icon: <FlipVertical20Regular />,
      on: ops.flipV,
      apply: (prev: ImageOperations) => ({ ...prev, flipV: !prev.flipV }),
    },
  ];

  const lockLabel = t("imageTools.lockAspect");

  return (
    <>
      <SettingsGroup
        title={t("imageTools.crop")}
        actions={
          !cropping && (
            <UiButton size="sm" title={`${t("imageTools.cropStart")} (C)`} onClick={onCropStart}>
              {t("imageTools.cropStart")}
            </UiButton>
          )
        }
      >
        <SettingsRow label={t("imageTools.cropPreset")}>
          <UiSelect
            options={[
              { value: "free", label: t("imageTools.cropFree") },
              { value: "original", label: t("imageTools.presetOriginal") },
              { value: "1_1", label: t("imageTools.crop1_1") },
              { value: "16_9", label: t("imageTools.crop16_9") },
              { value: "9_16", label: t("imageTools.crop9_16") },
              { value: "4_3", label: t("imageTools.crop4_3") },
              { value: "3_2", label: t("imageTools.crop3_2") },
            ]}
            value={ops.cropPreset}
            ariaLabel={t("imageTools.cropPreset")}
            onChange={onCropPresetChange}
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title={t("imageTools.size")}>
        <div className="ui-dims">
          <input
            type="number"
            className="ui-input"
            aria-label={t("imageTools.width")}
            title={t("imageTools.width")}
            min={1}
            value={String(width)}
            onChange={(e) => setWidth(Math.max(1, Number(e.target.value) || 1))}
          />
          <UiButton
            size="sm"
            variant="subtle"
            iconOnly
            className={ops.lockAspect ? "ui-dims-lock is-active" : "ui-dims-lock"}
            title={lockLabel}
            aria-label={lockLabel}
            aria-pressed={ops.lockAspect}
            onClick={toggleLock}
          >
            {ops.lockAspect ? <Link16Regular /> : <LinkDismiss16Regular />}
          </UiButton>
          <input
            type="number"
            className="ui-input"
            aria-label={t("imageTools.height")}
            title={t("imageTools.height")}
            min={1}
            value={String(height)}
            onChange={(e) => setHeight(Math.max(1, Number(e.target.value) || 1))}
          />
          <span className="ui-muted">px</span>
        </div>
        <UiPillGroup
          size="sm"
          options={SCALE_PERCENTS.map((p) => ({ value: String(p), label: `${p}%` }))}
          value={ops.resizeActive ? String(ops.scalePercent ?? "") : "100"}
          onChange={(v) => setScale(Number(v))}
        />
        <SettingsRow label={t("imageTools.presets")}>
          <UiSelect
            options={[
              { value: "fhd", label: t("imageTools.presetFullHd") },
              { value: "4k", label: t("imageTools.preset4k") },
              { value: "square", label: t("imageTools.presetSquare") },
              { value: "story", label: t("imageTools.presetStory") },
              { value: "classic", label: t("imageTools.presetClassic") },
            ]}
            value={Object.keys(RESOLUTIONS).find((key) => RESOLUTIONS[key][0] === width && RESOLUTIONS[key][1] === height)}
            placeholder={t("common.choose")}
            ariaLabel={t("imageTools.presets")}
            onChange={setResolution}
          />
        </SettingsRow>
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
            onChange={(filter) => onOpsChange((prev) => ({ ...prev, filter }))}
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup
        title={t("imageTools.turn")}
        actions={
          <div className="ui-set-tools">
            {turns.map(({ label, icon, on, apply }) => (
              <UiButton
                key={label}
                size="sm"
                variant="subtle"
                iconOnly
                className={on ? "is-active" : undefined}
                title={label}
                aria-label={label}
                aria-pressed={on}
                onClick={() => onOpsChange(apply)}
              >
                {icon}
              </UiButton>
            ))}
          </div>
        }
      />
    </>
  );
}
