import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatDuration } from "../../lib/format";

const round = (sec: number) => Math.round(sec * 100) / 100;

interface TrimFieldsProps {
  start: number;
  end: number;
  duration: number;
  onChange: (start: number, end: number) => void;
  minLength?: number;
  /** Length of the output when it differs from the range (e.g. after a speed change). */
  outputSeconds?: number;
  /** Controls at the end of the line. */
  children?: ReactNode;
}

/** Start and end of a trim range typed in seconds, under a TrimTimeline. */
export function TrimFields({ start, end, duration, onChange, minLength = 0.1, outputSeconds = end - start, children }: TrimFieldsProps) {
  const { t } = useTranslation();

  return (
    <div className="ui-trim">
      <label>
        {t("common.trimStart")}
        <input
          className="ui-input ui-set-number"
          type="number"
          step={0.1}
          min={0}
          value={String(round(start))}
          onChange={(e) => onChange(Math.max(0, Math.min(end - minLength, Number(e.target.value) || 0)), end)}
        />
        s
      </label>
      <label>
        {t("common.trimEnd")}
        <input
          className="ui-input ui-set-number"
          type="number"
          step={0.1}
          min={0}
          max={round(duration)}
          value={String(round(end))}
          onChange={(e) => onChange(start, Math.min(duration, Math.max(start + minLength, Number(e.target.value) || 0)))}
        />
        s
      </label>
      <span>{t("common.trimLength", { duration: formatDuration(outputSeconds) })}</span>
      {children && <div className="ui-trim-end">{children}</div>}
    </div>
  );
}
