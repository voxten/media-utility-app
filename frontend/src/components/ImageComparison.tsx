// The picture before and after, in the view chosen with CompareModes.

import { useTranslation } from "react-i18next";
import { UiSegmented } from "../design/controls";
import { CompareSlider } from "./CompareSlider";
import { PictureFrame } from "./PictureFrame";

export type CompareViewMode = "split" | "side" | "after" | "before";

export function CompareModes({ mode, onChange }: { mode: CompareViewMode; onChange: (mode: CompareViewMode) => void }) {
  const { t } = useTranslation();
  return (
    <div className="ui-compare-modes">
      <UiSegmented<CompareViewMode>
        options={[
          { value: "split", label: t("common.viewSplit") },
          { value: "side", label: t("common.viewSide") },
          { value: "after", label: t("common.viewAfter") },
          { value: "before", label: t("common.viewBefore") },
        ]}
        value={mode}
        ariaLabel={t("common.viewMode")}
        onChange={onChange}
      />
    </div>
  );
}

interface ImageComparisonProps {
  mode: CompareViewMode;
  before: string;
  after: string;
  beforeLabel?: string;
  afterLabel?: string;
  ratio?: number;
}

export function ImageComparison({ mode, before, after, beforeLabel, afterLabel, ratio }: ImageComparisonProps) {
  const { t } = useTranslation();
  const bLabel = beforeLabel ?? t("common.before");
  const aLabel = afterLabel ?? t("common.after");

  if (mode === "split") {
    return <CompareSlider before={before} after={after} beforeLabel={bLabel} afterLabel={aLabel} aspectRatio={ratio} />;
  }
  if (mode === "side") {
    return (
      <div className="ui-compare-side">
        <span className="ui-image-tag">{bLabel}</span>
        <span className="ui-image-tag">{aLabel}</span>
        <PictureFrame src={before} alt={bLabel} ratio={ratio} />
        <PictureFrame src={after} alt={aLabel} ratio={ratio} />
      </div>
    );
  }
  return mode === "before" ? (
    <PictureFrame src={before} alt={bLabel} ratio={ratio} />
  ) : (
    <PictureFrame src={after} alt={aLabel} ratio={ratio} />
  );
}
