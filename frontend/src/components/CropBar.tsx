// Takes the place of the tools above a picture while it is being cropped.

import { useEffect } from "react";
import { useEventCallback } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { UiButton, UiPillGroup } from "../design/controls";
import { CheckIcon } from "../design/icons";
import { hasCommandModifier, isTypingTarget } from "../lib/keyboard";

const RATIOS = ["1_1", "16_9", "9_16", "4_3", "3_2"];

interface CropBarProps {
  /** Chosen proportions; without `onPresetChange` any are allowed. */
  preset?: string;
  onPresetChange?: (preset: string) => void;
  onReset?: () => void;
  onCancel: () => void;
  onApply: () => void;
}

export function CropBar({ preset = "free", onPresetChange, onReset, onCancel, onApply }: CropBarProps) {
  const { t } = useTranslation();

  const onKey = useEventCallback((e: KeyboardEvent) => {
    if ((e.key !== "Enter" && e.key !== "Escape") || hasCommandModifier(e) || isTypingTarget(e.target)) return;
    e.preventDefault();
    if (e.key === "Enter") onApply();
    else onCancel();
  });
  useEffect(() => {
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onKey]);

  return (
    <div className="ui-wb-tools">
      {onPresetChange && (
        <UiPillGroup
          size="sm"
          value={preset}
          onChange={onPresetChange}
          options={[
            { value: "free", label: t("common.cropFree") },
            { value: "original", label: t("common.cropOriginal") },
            ...RATIOS.map((ratio) => ({ value: ratio, label: ratio.replace("_", ":") })),
          ]}
        />
      )}
      {onReset && (
        <UiButton size="sm" variant="subtle" onClick={onReset}>
          {t("common.cropReset")}
        </UiButton>
      )}
      <div className="ui-wb-tools-end">
        <UiButton size="sm" variant="subtle" title="Esc" onClick={onCancel}>
          {t("common.cancel")}
        </UiButton>
        <UiButton size="sm" variant="primary" title="Enter" onClick={onApply}>
          <CheckIcon size={14} />
          {t("common.cropApply")}
        </UiButton>
      </div>
    </div>
  );
}
