// A picture as large as its place allows, with the checkerboard only behind its transparent parts.

import { useState, type CSSProperties } from "react";

interface PictureFrameProps {
  src: string;
  alt?: string;
  /** Width to height, when it is known before the picture loads. */
  ratio?: number;
}

export function PictureFrame({ src, alt = "", ratio }: PictureFrameProps) {
  const [loaded, setLoaded] = useState<number>();
  const shown = ratio ?? loaded;
  return (
    <div className="ui-fit">
      <div className={shown ? "ui-picture" : undefined} style={{ "--ratio": shown ?? 1 } as CSSProperties}>
        <img
          src={src}
          alt={alt}
          draggable={false}
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => naturalHeight > 0 && setLoaded(naturalWidth / naturalHeight)}
        />
      </div>
    </div>
  );
}
