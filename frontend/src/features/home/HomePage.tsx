import { useMemo, useState } from "react";
import { FolderOpen16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { TOOL_RAIL_GROUPS, toolForJob, toolsInRailGroup } from "../../app/tools";
import { revealTarget } from "../../components/jobRow/targets";
import { UiButton } from "../../design/controls";
import { ArrowRightIcon, CheckIcon, LinkIcon } from "../../design/icons";
import { api } from "../../lib/bridge";
import { linkFromText, openClipboardLink } from "../../lib/clipboardLink";
import { claimDrop, DROP_ZONE_ATTR } from "../../lib/drop";
import { allFilesFilter } from "../../lib/fileTypes";
import { translateMessage } from "../../lib/jobMessage";
import { navigate } from "../../lib/router";
import { useOpenPath } from "../../lib/useOpenPath";
import { earlierJobs, listedJobs, useJobs } from "../../stores/jobs";
import { useTransferStore } from "../../stores/transfer";

const RECENT_LIMIT = 5;

/** Paste a link (opens in its download tool) or drop files (opens the "Send to" picker). */
function StartField() {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [over, setOver] = useState(false);
  const link = linkFromText(text);

  const open = () => link && openClipboardLink(link);
  const pickTool = (files: string[]) =>
    files.length && useTransferStore.getState().openModal(files, undefined, "drop");
  const browse = async () => pickTool(await api.dialogs.openFiles([allFilesFilter(t)]));

  return (
    <div
      {...{ [DROP_ZONE_ATTR]: "" }}
      className={`home-start${over ? " is-over" : ""}`}
      onDragEnter={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        claimDrop(e, pickTool);
      }}
    >
      <LinkIcon size={18} />
      <input
        value={text}
        placeholder={t("home.startPlaceholder")}
        aria-label={t("home.startPlaceholder")}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && open()}
      />
      {link ? (
        <UiButton variant="primary" size="lg" onClick={open}>
          {t("common.open")}
          <ArrowRightIcon size={14} />
        </UiButton>
      ) : (
        <UiButton size="lg" onClick={browse}>
          {t("common.browse")}
        </UiButton>
      )}
    </div>
  );
}

function Tools() {
  const { t } = useTranslation();
  return (
    <div className="home-tools">
      {TOOL_RAIL_GROUPS.map((group) => (
        <section key={group.id}>
          <div className="ui-section-head">
            <h2>{t(group.labelKey)}</h2>
          </div>
          {toolsInRailGroup(group.id).map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                className="home-tool"
                title={t(`tools.${tool.id}.description`)}
                onClick={() => navigate(tool.id)}
              >
                <Icon />
                <span className="ui-truncate">{t(`tools.${tool.id}.name`)}</span>
              </button>
            );
          })}
        </section>
      ))}
    </div>
  );
}

function RecentResults() {
  const { t } = useTranslation();
  const { reveal } = useOpenPath();
  const jobs = useJobs(useShallow((s) => listedJobs(s).filter((job) => job.status === "done")));
  const earlier = useJobs(useShallow((s) => earlierJobs(s.history, s.jobs).filter((entry) => entry.status === "done")));

  const rows = useMemo(
    () =>
      [
        ...jobs.map((job) => ({ id: job.id, kind: job.kind, title: job.title, path: revealTarget(job.result) })),
        ...earlier.map((entry) => ({
          id: entry.id,
          kind: entry.kind,
          title: entry.title,
          path: entry.available ? entry.outputs[0] : null,
        })),
      ]
        .filter((row) => row.path)
        .slice(0, RECENT_LIMIT),
    [jobs, earlier],
  );

  if (!rows.length) return null;

  return (
    <section>
      <div className="ui-section-head">
        <h2>{t("home.recent")}</h2>
      </div>
      <div className="ui-section-card">
        {rows.map((row) => {
          const tool = toolForJob(row.kind);
          const toolName = tool ? t(`tools.${tool.id}.name`) : "";
          const title = translateMessage(t, row.title) || toolName;
          return (
            <div key={row.id} className="home-recent">
              <CheckIcon size={16} className="ui-sage" />
              <span className="home-recent-title ui-truncate" title={title}>
                {title}
              </span>
              {toolName !== title && <span className="ui-muted">{toolName}</span>}
              <UiButton size="sm" variant="subtle" onClick={() => reveal(row.path!)}>
                <FolderOpen16Regular />
                {t("common.showInFolder")}
              </UiButton>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="ui-plain">
      <div className="ui-plain-inner">
        <StartField />
        <Tools />
        <RecentResults />
      </div>
    </div>
  );
}
