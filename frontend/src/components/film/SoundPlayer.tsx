// Playback of a recording without a picture: `SoundSource` plays, the other parts show and move it.

import { useEffect, useMemo, useRef, useState } from "react";
import { Spinner } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { UiButton } from "../../design/controls";
import { PauseIcon, PlayIcon } from "../../design/icons";
import { formatDuration } from "../../lib/format";
import type { WaveformData } from "../../lib/types";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import type { Film } from "./film";
import { waveBars } from "./waveBars";

export function SoundSource({ film }: { film: Film }) {
  const url = useStore(film.store, (s) => s.url);
  useToolShortcuts({ play: film.toggle });
  return <video hidden ref={film.attach} src={url ?? undefined} preload="auto" />;
}

interface SeekProps {
  film: Film;
  duration: number;
  className?: string;
}

export function SeekSlider({ film, duration, className = "ui-slider" }: SeekProps) {
  const { t } = useTranslation();
  const time = useStore(film.store, (s) => s.time);
  return (
    <input
      type="range"
      className={className}
      min={0}
      max={Math.max(duration, 0.1)}
      step={0.1}
      value={Math.min(time, duration)}
      onChange={(e) => film.seek(Number(e.target.value))}
      aria-label={t("common.seek")}
      aria-valuetext={formatDuration(time)}
    />
  );
}

export function SoundControls({ film, duration, slider }: { film: Film; duration: number; slider?: boolean }) {
  const { t } = useTranslation();
  const playing = useStore(film.store, (s) => s.playing);
  const loading = useStore(film.store, (s) => s.loading);
  const failed = useStore(film.store, (s) => s.failed);
  const second = useStore(film.store, (s) => Math.floor(s.time));
  return (
    <div className="ui-player">
      <UiButton iconOnly disabled={failed} onClick={film.toggle} aria-label={playing ? t("common.pause") : t("common.play")}>
        {loading && playing ? <Spinner size="extra-tiny" /> : playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
      </UiButton>
      {slider && <SeekSlider film={film} duration={duration} />}
      <span className="ui-player-time">
        {formatDuration(second)} / {formatDuration(duration)}
      </span>
    </div>
  );
}

const BAR_WIDTH = 3;
const BAR_STEP = 5;

/** The whole recording from edge to edge (flat until `wave` arrives), with the part already played in the accent colour; click to move through it. */
export function SoundWave({ film, duration, wave }: { film: Film; duration: number; wave: WaveformData | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Set on the element, so the bars are not drawn again for every frame.
  useEffect(() => {
    const place = () => box.current?.style.setProperty("--played", `${(film.store.getState().time / Math.max(duration, 0.1)) * 100}%`);
    place();
    return film.store.subscribe(place);
  }, [film, duration]);

  const bars = useMemo(() => {
    const count = Math.floor((size.width + BAR_STEP - BAR_WIDTH) / BAR_STEP);
    return waveBars(wave?.points ?? [], count).map((level, i) => {
      const height = Math.max(BAR_WIDTH, level * size.height);
      return <rect key={i} x={i * BAR_STEP} y={(size.height - height) / 2} width={BAR_WIDTH} height={height} rx={BAR_WIDTH / 2} />;
    });
  }, [size, wave]);

  return (
    <div ref={box} className={`ui-sound-wave${wave ? "" : " is-loading"}`} aria-busy={!wave}>
      <svg aria-hidden>{bars}</svg>
      <svg aria-hidden className="is-played">
        {bars}
      </svg>
      <SeekSlider film={film} duration={duration} className="ui-sound-seek" />
    </div>
  );
}
