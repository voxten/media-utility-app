import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { formatBytes, formatDuration } from "../../lib/format";
import { translateMessage } from "../../lib/jobMessage";
import type { SubtaskAction } from "./targets";

function fileSide(t: TFunction, item: SubtaskAction): string {
  switch (item.status) {
    case "done":
      return item.size ? formatBytes(item.size) : "";
    case "running":
      if (item.eta != null) return t("common.eta", { time: formatDuration(item.eta) });
      return item.percent != null ? `${Math.round(item.percent)}%` : "";
    case "pending":
      return t("jobs.pending");
    case "skipped":
      return t("download.itemStatus.skipped");
    case "unknown":
      return "";
    default:
      return t(`common.jobStatus.${item.status}`);
  }
}

/** Files of a batch: the name, and its size, time left or state. */
export function BatchFiles({ items }: { items: SubtaskAction[] }) {
  const { t } = useTranslation();
  return (
    <ul className="app-job-files">
      {items.map((item) => {
        const title = translateMessage(t, item.title);
        return (
          <li key={String(item.id)} className={`app-job-file is-${item.status}`}>
            <span
              className="app-job-file-name ui-truncate"
              title={item.url && item.url !== item.title ? `${title}\n${item.url}` : title}
            >
              {title}
            </span>
            <span className="app-job-file-side">{fileSide(t, item)}</span>
            {item.status === "error" && item.error && (
              <span className="app-job-file-error">{translateMessage(t, item.error)}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
