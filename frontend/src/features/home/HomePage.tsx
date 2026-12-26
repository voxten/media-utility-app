import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TOOL_RAIL_GROUPS, toolsInRailGroup } from "../../app/tools";
import { UiButton } from "../../design/controls";
import { ArrowRightIcon, LinkIcon } from "../../design/icons";
import { api } from "../../lib/bridge";
import { linkFromText, openClipboardLink } from "../../lib/clipboardLink";
import { claimDrop, DROP_ZONE_ATTR } from "../../lib/drop";
import { allFilesFilter } from "../../lib/fileTypes";
import { navigate } from "../../lib/router";
import { useTransferStore } from "../../stores/transfer";
import { RecentFiles } from "./RecentFiles";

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

export default function HomePage() {
  return (
    <div className="ui-plain">
      <div className="ui-plain-inner">
        <StartField />
        <RecentFiles />
        <Tools />
      </div>
    </div>
  );
}
