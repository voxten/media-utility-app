// The picture being edited, fitted to its place, with the crop box on top while cropping.

import { useEffect, useRef, useState } from "react";
import { makeStyles, mergeClasses } from "@fluentui/react-components";
import { InteractiveCropOverlay, type CropRect } from "./InteractiveCropOverlay";

const useStyles = makeStyles({
  stage: {
    position: "relative",
    width: "100%",
    height: "100%",
    minWidth: 0,
    minHeight: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  frame: { position: "relative", flexShrink: 0, borderRadius: "4px", lineHeight: 0, userSelect: "none" },
  image: {
    position: "absolute",
    top: "50%",
    left: "50%",
    maxWidth: "none",
    borderRadius: "4px",
    userSelect: "none",
    pointerEvents: "none",
  },
});

interface ImageCanvasStageProps {
  imageSrc: string | null;
  /** Size of the picture as it is seen, after `turn`. */
  naturalWidth: number;
  naturalHeight: number;
  /** How to turn the picture; it is clockwise, then flipped. */
  turn?: { rotation: number; flipH: boolean; flipV: boolean };
  /** Fills the place with a small picture too. */
  enlarge?: boolean;
  cropping: boolean;
  crop: CropRect;
  cropPreset: string;
  onCropChange: (crop: CropRect) => void;
  onApplyCrop: () => void;
}

export function ImageCanvasStage({
  imageSrc,
  naturalWidth,
  naturalHeight,
  turn,
  enlarge,
  cropping,
  crop,
  cropPreset,
  onCropChange,
  onApplyCrop,
}: ImageCanvasStageProps) {
  const styles = useStyles();
  const stageRef = useRef<HTMLDivElement>(null);
  const [{ w, h }, setDisplaySize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !naturalWidth || !naturalHeight) return;
    const fit = () => {
      const scale = Math.min(stage.clientWidth / naturalWidth, stage.clientHeight / naturalHeight, enlarge ? Infinity : 1);
      setDisplaySize({ w: Math.max(1, Math.floor(naturalWidth * scale)), h: Math.max(1, Math.floor(naturalHeight * scale)) });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [naturalWidth, naturalHeight, enlarge]);

  const { rotation = 0, flipH = false, flipV = false } = turn ?? {};
  const onSide = rotation % 180 !== 0;

  return (
    <div ref={stageRef} className={styles.stage}>
      {imageSrc && w > 0 && h > 0 && (
        <div className={mergeClasses("ui-picture-back", styles.frame)} style={{ width: w, height: h }}>
          <img
            className={styles.image}
            src={imageSrc}
            alt=""
            style={{
              width: onSide ? h : w,
              height: onSide ? w : h,
              transform: `translate(-50%, -50%) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1}) rotate(${rotation}deg)`,
            }}
          />
          {cropping && (
            <InteractiveCropOverlay
              naturalWidth={naturalWidth}
              naturalHeight={naturalHeight}
              displayedWidth={w}
              displayedHeight={h}
              crop={crop}
              cropPreset={cropPreset}
              onCropChange={onCropChange}
              onApplyCrop={onApplyCrop}
            />
          )}
        </div>
      )}
    </div>
  );
}
