import { useEffect, useRef, useState, type ReactNode } from "react";
import { makeStyles, Spinner } from "@fluentui/react-components";
import {
  Document24Regular,
  DocumentPdf24Regular,
  Image24Regular,
  MusicNote224Regular,
  Video24Regular,
  type FluentIcon,
} from "@fluentui/react-icons";
import { mediaKind, type MediaKind } from "../lib/fileTypes";
import { useThumbnail } from "../lib/useThumbnail";

const KIND_ICONS: Record<MediaKind, FluentIcon> = {
  audio: MusicNote224Regular,
  gif: Image24Regular,
  image: Image24Regular,
  pdf: DocumentPdf24Regular,
  video: Video24Regular,
};

const useStyles = makeStyles({
  slot: { display: "contents" },
});

interface FileThumbnailProps {
  path: string;
  className?: string;
  /** Shown when the file has no picture; the icon of its type by default. */
  fallback?: ReactNode;
}

/** True once the element's container has come near the visible part of the page. */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(typeof IntersectionObserver === "undefined");

  useEffect(() => {
    const node = ref.current;
    if (seen || !node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: "200px" },
    );
    observer.observe(node.parentElement ?? node);
    return () => observer.disconnect();
  }, [seen]);

  return { ref, seen };
}

export function FileThumbnail({ path, className, fallback }: FileThumbnailProps) {
  const styles = useStyles();
  const { ref, seen } = useSeen<HTMLSpanElement>();
  const kind = mediaKind(path);
  // Files of an unknown type are tried too: the backend reads more image formats than the tools take.
  const silent = kind === "audio";
  const thumb = useThumbnail(silent ? null : path, seen);
  const KindIcon = kind ? KIND_ICONS[kind] : Document24Regular;
  let content: ReactNode;
  if (!silent && thumb === undefined) content = <Spinner size="extra-tiny" />;
  else if (!thumb) content = fallback ?? <KindIcon />;
  else content = <img src={thumb.dataUrl} className={className} alt="" draggable={false} />;
  return (
    <span ref={ref} className={styles.slot}>
      {content}
    </span>
  );
}
