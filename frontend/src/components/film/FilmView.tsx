import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Spinner } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { PauseIcon, PlayIcon } from "../../design/icons";
import { formatDuration } from "../../lib/format";
import type { VideoInfo } from "../../lib/types";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { createFilm, type Film } from "./film";

/** The player of a page; stops when the page closes. */
export function useFilm(): Film {
  const [film] = useState(createFilm);
  useEffect(() => () => film.pause(), [film]);
  return film;
}

interface FilmViewProps {
  film: Film;
  media: VideoInfo;
  /** Shape of the picture when it is not the film's own. */
  ratio?: number;
  /** Crops the film to `ratio` instead of leaving bars. */
  fill?: boolean;
  /** Drawn over the picture; sizes in `cqmin` are shares of its shorter side. */
  children?: ReactNode;
}

/** A film with its picture; a recording without one is played by the parts in `SoundPlayer`. */
export function FilmView({ film, media, ratio = media.width / media.height, fill, children }: FilmViewProps) {
  const { t } = useTranslation();
  const url = useStore(film.store, (s) => s.url);
  const playing = useStore(film.store, (s) => s.playing);
  const loading = useStore(film.store, (s) => s.loading);
  const failed = useStore(film.store, (s) => s.failed);
  useToolShortcuts({ play: film.toggle });

  return (
    <div className="ui-film-stage">
      <div className={`ui-film${fill ? " is-filled" : ""}`} style={{ "--film-ratio": ratio } as CSSProperties}>
        <video ref={film.attach} src={url ?? undefined} poster={media.thumbnail || undefined} preload="auto" onClick={film.toggle} />
        {children}
        {!failed && (
          <button type="button" className="ui-film-play" onClick={film.toggle} aria-label={playing ? t("common.pause") : t("common.play")}>
            {loading && playing ? <Spinner size="extra-tiny" /> : playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
            <FilmTime film={film} />
          </button>
        )}
      </div>
    </div>
  );
}

function FilmTime({ film }: { film: Film }) {
  return <span>{formatDuration(useStore(film.store, (s) => Math.floor(s.time)))}</span>;
}
