import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import type { Film } from "../../components/film/film";
import { SettingsRow, SettingsSwitch } from "../../components/SettingsPanel";
import { UiSegmented, UiSlider } from "../../design/controls";
import type { SubtitleLook, VideoInfo } from "../../lib/types";
import { lineAt, type SubtitleLine } from "./lines";

export const DEFAULT_LOOK: SubtitleLook = { size: 0.055, position: "bottom", background: true };

interface LookFieldsProps {
  look: SubtitleLook;
  media: VideoInfo;
  onChange: (look: SubtitleLook) => void;
}

export function LookFields({ look, media, onChange }: LookFieldsProps) {
  const { t } = useTranslation();
  const side = Math.min(media.width, media.height);
  return (
    <>
      <UiSlider
        label={t("transcribe.look.size")}
        value={Math.round(look.size * 1000)}
        min={30}
        max={110}
        format={(value) => `${Math.round((value / 1000) * side)} px`}
        onChange={(value) => onChange({ ...look, size: value / 1000 })}
      />
      <SettingsRow label={t("transcribe.look.position")} stacked>
        <UiSegmented<SubtitleLook["position"]>
          value={look.position}
          onChange={(position) => onChange({ ...look, position })}
          ariaLabel={t("transcribe.look.position")}
          options={[
            { value: "bottom", label: t("transcribe.look.bottom") },
            { value: "top", label: t("transcribe.look.top") },
          ]}
        />
      </SettingsRow>
      <SettingsSwitch
        label={t("transcribe.look.background")}
        checked={look.background}
        onChange={(background) => onChange({ ...look, background })}
      />
    </>
  );
}

/** The line being spoken, drawn the way `backend/services/subtitles.py` draws it into the film. */
export function Caption({ film, lines, look }: { film: Film; lines: SubtitleLine[]; look: SubtitleLook }) {
  const text = useStore(film.store, (s) => lineAt(lines, s.time)?.text.trim());
  const box = useRef<HTMLSpanElement>(null);

  // CSS leaves a wrapped box as wide as the space it had; the film gets one as wide as its longest line.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.width = "";
    const range = document.createRange();
    range.selectNodeContents(el);
    const longest = Math.max(...Array.from(range.getClientRects(), (rect) => rect.width));
    el.style.width = `${longest / parseFloat(getComputedStyle(el).fontSize) + 0.02}em`;
  }, [text, look]);

  if (!text) return null;
  const className = ["ui-caption", look.position === "top" && "is-top", look.background && "has-plate"].filter(Boolean).join(" ");
  return (
    <p className={className} style={{ fontSize: `${look.size * 100}cqmin` }}>
      <span ref={box}>{text}</span>
    </p>
  );
}
