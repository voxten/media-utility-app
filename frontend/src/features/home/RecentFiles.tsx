import { useEffect, useMemo, useState } from "react";
import { ArrowRight16Regular, Folder24Regular, FolderOpen16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { toolForJob } from "../../app/tools";
import { FileThumbnail } from "../../components/FileThumbnail";
import { UiButton } from "../../design/controls";
import { FileTextIcon } from "../../design/icons";
import { fileName } from "../../lib/format";
import { useOpenPath } from "../../lib/useOpenPath";
import { useJobs } from "../../stores/jobs";
import { useTransferStore } from "../../stores/transfer";
import { formatAgo, recentFiles, type RecentFile } from "./recent";

const RECENT_LIMIT = 5;
const CLOCK_MS = 60_000;

/** Unix time in seconds, moved forward every minute so "5 min ago" stays true. */
function useNow() {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() / 1000), CLOCK_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function RecentTile({ file, now }: { file: RecentFile; now: number }) {
  const { t, i18n } = useTranslation();
  const { openPath, reveal } = useOpenPath();
  const name = fileName(file.path);
  const info = [formatAgo(file.finishedAt, Math.max(now, file.finishedAt), i18n.language)];
  if (file.count > 1) info.push(t("jobs.summary.files", { count: file.count }));

  return (
    <div className="home-recent">
      <button
        type="button"
        className="home-recent-open"
        title={file.path}
        onClick={() => (file.count > 1 ? reveal(file.path) : openPath(file.path))}
      >
        <span className="home-recent-thumb">
          {file.files.length ? <FileThumbnail path={file.path} fallback={<FileTextIcon size={22} />} /> : <Folder24Regular />}
        </span>
        <span className="home-recent-name ui-truncate">{name}</span>
        <span className="home-recent-info ui-truncate">{info.join(" \u00b7 ")}</span>
      </button>
      <div className="home-recent-actions">
        {file.files.length > 0 && (
          <UiButton
            size="sm"
            variant="subtle"
            iconOnly
            title={t("transfer.sendTo")}
            aria-label={t("transfer.sendTo")}
            onClick={() => useTransferStore.getState().openModal(file.files, toolForJob(file.kind)?.id)}
          >
            <ArrowRight16Regular />
          </UiButton>
        )}
        <UiButton
          size="sm"
          variant="subtle"
          iconOnly
          title={t("common.showInFolder")}
          aria-label={t("common.showInFolder")}
          onClick={() => reveal(file.path)}
        >
          <FolderOpen16Regular />
        </UiButton>
      </div>
    </div>
  );
}

/** The files finished most recently, by their picture and name. */
export function RecentFiles() {
  const { t } = useTranslation();
  const now = useNow();
  const history = useJobs((s) => s.history);
  const files = useMemo(() => recentFiles(history, RECENT_LIMIT), [history]);
  if (!files.length) return null;

  return (
    <section>
      <div className="ui-section-head">
        <h2>{t("home.recent")}</h2>
      </div>
      <div className="home-recents">
        {files.map((file) => (
          <RecentTile key={file.id} file={file} now={now} />
        ))}
      </div>
    </section>
  );
}
