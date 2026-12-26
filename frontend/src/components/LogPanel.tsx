import { useEffect, useRef, useState } from "react";
import { ChevronDown16Regular, ChevronRight16Regular, Copy16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { UiButton, UiStatus } from "../design/controls";
import type { LogEntry } from "../lib/types";
import { translateMessage } from "../lib/jobMessage";

const MAX_VISIBLE = 500;

interface LogPanelProps {
  logs: LogEntry[];
  title?: string;
  defaultOpen?: boolean;
}

export function LogPanel({ logs, title, defaultOpen = false }: LogPanelProps) {
  const { t } = useTranslation();
  const errors = logs.filter((l) => l.level === "error").length;
  const [open, setOpen] = useState(defaultOpen);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logs.length, open]);

  // Errors deserve attention: open the panel automatically when the first one arrives.
  const hasErrors = errors > 0;
  useEffect(() => {
    if (hasErrors) setOpen(true);
  }, [hasErrors]);

  const lines = logs.slice(-MAX_VISIBLE).map((log) => ({
    ...log,
    text: translateMessage(t, log.message, log.params),
    clock: new Date(log.time * 1000).toLocaleTimeString(),
  }));

  const copy = () => navigator.clipboard?.writeText(lines.map((l) => `[${l.clock}] ${l.text}`).join("\n"));

  return (
    <div className="ui-log">
      <div className="ui-log-head">
        <button type="button" className="ui-log-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? <ChevronDown16Regular /> : <ChevronRight16Regular />}
          {title ?? t("common.log")}
        </button>
        {errors > 0 && <UiStatus tone="error">{t("common.errorsCount", { count: errors })}</UiStatus>}
        <UiButton
          size="sm"
          variant="subtle"
          iconOnly
          title={t("common.copy")}
          aria-label={t("common.copy")}
          disabled={!logs.length}
          onClick={copy}
        >
          <Copy16Regular />
        </UiButton>
      </div>
      {open && (
        <div className="ui-log-lines" ref={listRef}>
          {lines.length === 0 && t("common.logEmpty")}
          {lines.map((line, i) => (
            <div key={i} className={`ui-log-line is-${line.level}`}>
              <span className="ui-log-time">{line.clock}</span>
              {line.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
