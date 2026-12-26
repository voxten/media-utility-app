// The row above the picture: crop, turns and flips, or the proportions while cropping.

import { useTranslation } from "react-i18next";
import { CropBar } from "../../components/CropBar";
import { UiButton } from "../../design/controls";
import { CropIcon, FlipHorizontalIcon, FlipVerticalIcon, RotateLeftIcon, RotateRightIcon } from "../../design/icons";
import { withQuarterTurn } from "./operations";
import type { ImageOperations } from "./types";
import type { ImageEditor } from "./useImageEditor";

const TURNS = [
  { labelKey: "imageTools.rotateLeft", Icon: RotateLeftIcon, apply: (prev: ImageOperations) => withQuarterTurn(prev, false) },
  { labelKey: "imageTools.rotateRight", Icon: RotateRightIcon, apply: (prev: ImageOperations) => withQuarterTurn(prev, true) },
];

const FLIPS = [
  { labelKey: "imageTools.flipH", Icon: FlipHorizontalIcon, side: "flipH" },
  { labelKey: "imageTools.flipV", Icon: FlipVerticalIcon, side: "flipV" },
] as const;

interface EditToolsProps {
  editor: ImageEditor;
  comparing: boolean;
  onCompare: (on: boolean) => void;
}

export function EditTools({ editor, comparing, onCompare }: EditToolsProps) {
  const { t } = useTranslation();
  const { ops, draft, current, updateOps } = editor;

  if (draft) {
    return (
      <CropBar preset={draft.preset} onPresetChange={editor.changeCropPreset} onCancel={editor.cancelCrop} onApply={editor.applyCrop} />
    );
  }

  const active = (on?: boolean) => (on ? "is-active" : undefined);
  return (
    <div className="ui-wb-tools">
      <UiButton size="sm" variant="subtle" className={active(ops?.cropActive)} disabled={!ops} title="C" onClick={editor.startCrop}>
        <CropIcon size={16} />
        {t("imageTools.cropStart")}
      </UiButton>
      <span className="ui-wb-tools-line" />
      {TURNS.map(({ labelKey, Icon, apply }) => (
        <UiButton
          key={labelKey}
          size="sm"
          variant="subtle"
          iconOnly
          disabled={!ops}
          title={t(labelKey)}
          aria-label={t(labelKey)}
          onClick={() => updateOps(apply)}
        >
          <Icon size={16} />
        </UiButton>
      ))}
      <span className="ui-wb-tools-line" />
      {FLIPS.map(({ labelKey, Icon, side }) => (
        <UiButton
          key={labelKey}
          size="sm"
          variant="subtle"
          iconOnly
          className={active(ops?.[side])}
          disabled={!ops}
          title={t(labelKey)}
          aria-label={t(labelKey)}
          aria-pressed={!!ops?.[side]}
          onClick={() => updateOps((prev) => ({ ...prev, [side]: !prev[side] }))}
        >
          <Icon size={16} />
        </UiButton>
      ))}
      <div className="ui-wb-tools-end">
        {current && editor.edited.has(current) && (
          <UiButton size="sm" variant="subtle" onClick={editor.resetAll}>
            {t("imageTools.reset")}
          </UiButton>
        )}
        <UiButton
          size="sm"
          variant="subtle"
          className={active(comparing)}
          disabled={!editor.picture}
          aria-pressed={comparing}
          onClick={() => onCompare(!comparing)}
        >
          {t("imageTools.compare")}
        </UiButton>
      </div>
    </div>
  );
}
