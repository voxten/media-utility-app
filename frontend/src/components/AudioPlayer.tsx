import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { UiButton } from "../design/controls";
import { PauseIcon, PlayIcon } from "../design/icons";
import { formatDuration } from "../lib/format";

export function AudioPlayer({ src, autoPlay }: { src: string; autoPlay?: boolean }) {
  const { t } = useTranslation();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setPosition(0);
    setPlaying(false);
  }, [src]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().catch(() => undefined);
    else audio.pause();
  };

  return (
    <div className="ui-player">
      <audio
        ref={audioRef}
        src={src}
        autoPlay={autoPlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onError={() => setPlaying(false)}
      />
      <UiButton iconOnly onClick={toggle} aria-label={playing ? t("common.pause") : t("common.play")}>
        {playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
      </UiButton>
      <input
        type="range"
        className="ui-slider"
        min={0}
        max={Math.max(duration, 0.1)}
        step={0.1}
        value={Math.min(position, duration || 0)}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (audioRef.current) audioRef.current.currentTime = next;
          setPosition(next);
        }}
        aria-label={t("common.seek")}
        aria-valuetext={formatDuration(position)}
      />
      <span className="ui-player-time">
        {formatDuration(position)} / {formatDuration(duration)}
      </span>
    </div>
  );
}
