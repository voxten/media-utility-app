import { useState } from "react";
import { makeStyles } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { UiSegmented } from "../design/controls";
import { CompareSlider } from "./CompareSlider";

export type CompareViewMode = "split" | "side" | "after" | "before";

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "12px",
    width: "100%",
    height: "100%",
    minWidth: 0,
    minHeight: 0,
  },
  content: { display: "flex", gap: "14px", flex: "1 1 0", width: "100%", minWidth: 0, minHeight: 0 },
  shot: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    flex: "1 1 0",
    minWidth: 0,
    minHeight: 0,
  },
  image: { flex: "0 1 auto", minHeight: 0, maxWidth: "100%", objectFit: "contain", borderRadius: "4px", display: "block" },
});

interface ImageComparisonProps {
  before: string;
  after: string;
  beforeLabel?: string;
  afterLabel?: string;
  initialMode?: CompareViewMode;
  aspectRatio?: number;
}

export function ImageComparison({
  before,
  after,
  beforeLabel,
  afterLabel,
  initialMode = "split",
  aspectRatio,
}: ImageComparisonProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [mode, setMode] = useState<CompareViewMode>(initialMode);

  const bLabel = beforeLabel ?? t("common.before");
  const aLabel = afterLabel ?? t("common.after");

  const shot = (src: string, label: string) => (
    <div className={styles.shot}>
      <span className="ui-image-tag">{label}</span>
      <img src={src} alt={label} className={styles.image} draggable={false} />
    </div>
  );

  return (
    <div className={styles.root}>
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
          onChange={setMode}
        />
      </div>

      <div className={styles.content}>
        {mode === "split" && (
          <CompareSlider
            before={before}
            after={after}
            beforeLabel={bLabel}
            afterLabel={aLabel}
            maxHeight="100%"
            aspectRatio={aspectRatio}
          />
        )}
        {(mode === "side" || mode === "before") && shot(before, bLabel)}
        {(mode === "side" || mode === "after") && shot(after, aLabel)}
      </div>
    </div>
  );
}
