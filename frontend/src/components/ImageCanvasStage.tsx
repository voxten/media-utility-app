import { useEffect, useRef, useState } from "react";
import { makeStyles, Spinner } from "@fluentui/react-components";
import { checkerboard } from "../lib/checkerboard";
import { InteractiveCropOverlay, type CropRect } from "./InteractiveCropOverlay";

const useStyles = makeStyles({
  stage: {
    position: "relative",
    width: "100%",
    height: "100%",
    minHeight: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    ...checkerboard(),
    padding: "16px",
    boxSizing: "border-box",
  },
  frame: {
    position: "relative",
    borderRadius: "4px",
    lineHeight: 0,
    userSelect: "none",
  },
  image: {
    position: "absolute",
    top: "50%",
    left: "50%",
    maxWidth: "none",
    userSelect: "none",
    pointerEvents: "none",
    borderRadius: "4px",
  },
});

interface ImageCanvasStageProps {
  imageSrc: string | null;
  /** Size of the picture as it is seen, after `turn`. */
  naturalWidth: number;
  naturalHeight: number;
  /** How to turn the picture: clockwise first, then flipped. */
  turn?: { rotation: number; flipH: boolean; flipV: boolean };
  cropping: boolean;
  crop: CropRect;
  cropPreset: string;
  isLoading?: boolean;
  onCropChange: (crop: CropRect) => void;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
  onResetCrop: () => void;
}

export function ImageCanvasStage({
  imageSrc,
  naturalWidth,
  naturalHeight,
  turn,
  cropping,
  crop,
  cropPreset,
  isLoading,
  onCropChange,
  onApplyCrop,
  onCancelCrop,
  onResetCrop,
}: ImageCanvasStageProps) {
  const styles = useStyles();
  const stageRef = useRef<HTMLDivElement>(null);
  const [displaySize, setDisplaySize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  // Measure stage and calculate fitted dimensions maintaining aspect ratio
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !naturalWidth || !naturalHeight) return;

    const fit = () => {
      const padding = 32;
      const sw = Math.max(100, stage.clientWidth - padding);
      const sh = Math.max(100, stage.clientHeight - padding);

      const scale = Math.min(sw / naturalWidth, sh / naturalHeight, 1);
      setDisplaySize({
        w: Math.max(1, Math.floor(naturalWidth * scale)),
        h: Math.max(1, Math.floor(naturalHeight * scale)),
      });
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [naturalWidth, naturalHeight]);

  const { rotation = 0, flipH = false, flipV = false } = turn ?? {};
  const onSide = rotation % 180 !== 0;

  return (
    <div ref={stageRef} className={styles.stage}>
      {isLoading && !imageSrc ? (
        <Spinner size="large" />
      ) : imageSrc && displaySize.w > 0 && displaySize.h > 0 ? (
        <div
          className={styles.frame}
          style={{
            width: `${displaySize.w}px`,
            height: `${displaySize.h}px`,
          }}
        >
          <img
            className={styles.image}
            src={imageSrc}
            alt=""
            style={{
              width: onSide ? displaySize.h : displaySize.w,
              height: onSide ? displaySize.w : displaySize.h,
              transform: `translate(-50%, -50%) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1}) rotate(${rotation}deg)`,
            }}
          />

          {cropping && (
            <InteractiveCropOverlay
              naturalWidth={naturalWidth}
              naturalHeight={naturalHeight}
              displayedWidth={displaySize.w}
              displayedHeight={displaySize.h}
              crop={crop}
              cropPreset={cropPreset}
              onCropChange={onCropChange}
              onApplyCrop={onApplyCrop}
              onCancelCrop={onCancelCrop}
              onResetCrop={onResetCrop}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
