// Preview of a file from the disk: the picture, a film or recording to play, or the first page of a PDF.
// A single <FilePreviewHost /> is mounted in the shell; `previewFile(path)` opens it.

import { useEffect, useState } from "react";
import { makeStyles, mergeClasses, Spinner } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { create } from "zustand";
import { api } from "../lib/bridge";
import { reportError } from "../lib/errors";
import { mediaKind } from "../lib/fileTypes";
import { fileName, formatBytes, formatDuration } from "../lib/format";
import type { VideoInfo } from "../lib/types";
import { useThumbnail } from "../lib/useThumbnail";
import { hasPicture } from "./film/film";
import { FilmView, useFilm } from "./film/FilmView";
import { SeekSlider, SoundControls, SoundSource } from "./film/SoundPlayer";
import { PreviewDialog, PreviewPicture, usePreviewBox } from "./PreviewDialog";

const useStyles = makeStyles({
  seek: { justifySelf: "stretch" },
  sound: { width: "min(86vw, 520px)", padding: "10px 0 4px" },
});

// `path` outlives `open` so the dialog keeps its content while it animates out.
const usePreviewStore = create<{ open: boolean; path: string }>(() => ({ open: false, path: "" }));

export const previewFile = (path: string) => usePreviewStore.setState({ open: true, path });

function Failed() {
  const { t } = useTranslation();
  return <p className="ui-muted">{t("errors.previewFailed")}</p>;
}

function PicturePreview({ path }: { path: string }) {
  const thumb = useThumbnail(path);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    api.image_editor
      .picture(path)
      .then((picture) => live && setUrl(picture.url))
      .catch((err) => reportError("preview", err));
    return () => {
      live = false;
    };
  }, [path]);

  if (thumb === undefined) return <Spinner size="small" />;
  if (!thumb) return <Failed />;
  return <PreviewPicture src={url ?? thumb.dataUrl} width={thumb.width} height={thumb.height} page={mediaKind(path) === "pdf"} />;
}

function FilmPlayer({ media }: { media: VideoInfo }) {
  const styles = useStyles();
  const film = useFilm();
  const box = usePreviewBox(media);
  useEffect(() => film.open(media), [film, media]);

  if (!hasPicture(media)) {
    return (
      <div className={styles.sound}>
        <SoundSource film={film} />
        <SoundControls film={film} duration={media.duration} slider />
      </div>
    );
  }
  return (
    <>
      <div className={box.className} style={box.style}>
        <FilmView film={film} media={media} />
      </div>
      <div className={mergeClasses("ui-player", styles.seek)}>
        <SeekSlider film={film} duration={media.duration} />
        <span className="ui-player-time">{formatDuration(media.duration)}</span>
      </div>
    </>
  );
}

function FilmPreview({ path }: { path: string }) {
  const [media, setMedia] = useState<VideoInfo | null>();

  useEffect(() => {
    let live = true;
    api.media_convert
      .probe(path)
      .then((info) => live && setMedia(info))
      .catch((err) => {
        reportError("preview", err);
        if (live) setMedia(null);
      });
    return () => {
      live = false;
    };
  }, [path]);

  if (media === undefined) return <Spinner size="small" />;
  return media ? <FilmPlayer media={media} /> : <Failed />;
}

function FileInfo({ path }: { path: string }) {
  const thumb = useThumbnail(path);
  if (!thumb) return null;
  const size = formatBytes(thumb.size);
  return <>{mediaKind(path) === "pdf" ? size : `${thumb.width}×${thumb.height} · ${size}`}</>;
}

export function FilePreviewHost() {
  const { open, path } = usePreviewStore();
  const kind = mediaKind(path);
  return (
    <PreviewDialog
      open={open}
      onClose={() => usePreviewStore.setState({ open: false })}
      name={fileName(path)}
      info={kind !== "audio" && <FileInfo path={path} />}
    >
      {kind === "video" || kind === "audio" ? <FilmPreview key={path} path={path} /> : <PicturePreview key={path} path={path} />}
    </PreviewDialog>
  );
}
