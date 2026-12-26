import { memo, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import type { Film } from "../../components/film/film";
import { XIcon } from "../../design/icons";
import { formatDuration } from "../../lib/format";
import { lineAt, type SubtitleLine } from "./lines";

interface LineListProps {
  film: Film;
  lines: SubtitleLine[];
  onText: (id: number, text: string) => void;
  onRemove: (id: number) => void;
}

export function LineList({ film, lines, onText, onRemove }: LineListProps) {
  const current = useStore(film.store, (s) => lineAt(lines, s.time)?.id);
  return (
    <div className="ui-lines">
      {lines.map((line) => (
        <Line key={line.id} line={line} active={line.id === current} film={film} onText={onText} onRemove={onRemove} />
      ))}
    </div>
  );
}

interface LineProps extends Omit<LineListProps, "lines"> {
  line: SubtitleLine;
  active: boolean;
}

const Line = memo(function Line({ line, active, film, onText, onRemove }: LineProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const goTo = () => {
    if (active) return;
    film.pause();
    film.seek(line.start);
  };

  return (
    <div ref={ref} className={`ui-line${active ? " is-active" : ""}`}>
      <button type="button" className="ui-line-time" onClick={goTo}>
        {formatDuration(Math.floor(line.start))}
      </button>
      <textarea
        value={line.text}
        rows={1}
        aria-label={t("transcribe.lineText", { time: formatDuration(Math.floor(line.start)) })}
        onFocus={goTo}
        onChange={(e) => onText(line.id, e.target.value)}
      />
      <button type="button" className="ui-line-remove" title={t("transcribe.removeLine")} aria-label={t("transcribe.removeLine")} onClick={() => onRemove(line.id)}>
        <XIcon size={11} />
      </button>
    </div>
  );
});
