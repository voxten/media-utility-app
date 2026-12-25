// Pieces shared by the panel proposals.

import type { ReactElement, ReactNode } from "react";
import { Menu, MenuDivider, MenuItem, MenuList, MenuPopover, MenuTrigger } from "@fluentui/react-components";
import {
  ArrowRight16Regular,
  ArrowClockwise16Regular,
  ArrowRepeatAll16Regular,
  Copy16Regular,
  Delete16Regular,
  Dismiss16Regular,
  Edit16Regular,
  Link16Regular,
  MoreHorizontal16Regular,
  Search16Regular,
} from "@fluentui/react-icons";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { SubtaskAction } from "../../../components/jobRow/targets";
import { UiButton } from "../../../design/controls";
import { formatBytes, formatDuration } from "../../../lib/format";
import { COPY } from "./copy";
import type { JobActions, JobPanelState, JobView } from "./jobView";

/** Facts of a line, separated by dots; empty ones are left out. */
export const facts = (...parts: Array<string | undefined>) => parts.filter(Boolean).join(" · ");

interface IconButtonProps {
  label: string;
  icon: ReactElement;
  pressed?: boolean;
  onClick: () => void;
}

export function IconButton({ label, icon, pressed, onClick }: IconButtonProps) {
  return (
    <UiButton
      variant="subtle"
      size="sm"
      iconOnly
      className="pj-icon-btn"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {icon}
    </UiButton>
  );
}

/** The job's picture, or its tool's icon on a tile of the same size. */
export function JobPicture({ view }: { view: JobView }) {
  const { Icon } = view;
  return (
    <span className="pj-picture" title={view.toolName}>
      {view.thumb ? <img src={view.thumb} alt="" /> : Icon && <Icon />}
    </span>
  );
}

export function ProgressTrack({ view }: { view: JobView }) {
  const { percent } = view;
  return (
    <span
      className={`ui-progress pj-track${percent == null ? " is-indeterminate" : ""}`}
      role="progressbar"
      aria-label={view.name}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent ?? undefined}
    >
      <span style={percent == null ? undefined : { width: `${percent}%` }} />
    </span>
  );
}

function MenuButton({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Menu positioning="below-end">
      <MenuTrigger disableButtonEnhancement>
        <button
          type="button"
          className="ui-btn ui-btn-subtle ui-btn-sm ui-btn-icon pj-icon-btn"
          title={t("common.more")}
          aria-label={t("common.more")}
        >
          <MoreHorizontal16Regular />
        </button>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>{children}</MenuList>
      </MenuPopover>
    </Menu>
  );
}

interface MoreMenuProps {
  view: JobView;
  actions: JobActions;
  /** "Send to" already has its own button next to the menu. */
  sendShown?: boolean;
}

/** What else can be done with a finished job. */
export function MoreMenu({ view, actions, sendShown }: MoreMenuProps) {
  const { t } = useTranslation();
  const { Icon } = view;
  return (
    <MenuButton>
      {view.sendPaths.length > 0 && !sendShown && (
        <MenuItem icon={<ArrowRight16Regular />} onClick={() => actions.send(view)}>
          {t("transfer.sendTo")}
        </MenuItem>
      )}
      {view.revealPath && (
        <MenuItem icon={<Copy16Regular />} onClick={() => actions.copyPath(view)}>
          {t("jobs.copyPath")}
        </MenuItem>
      )}
      {view.links.length > 0 && (
        <MenuItem icon={<Link16Regular />} onClick={() => actions.copyLinks(view)}>
          {t(view.links.length === 1 ? "jobs.copyLink" : "jobs.copyLinks")}
        </MenuItem>
      )}
      {view.error && (
        <MenuItem icon={<Copy16Regular />} onClick={() => actions.copyError(view)}>
          {t("jobs.copyError")}
        </MenuItem>
      )}
      <MenuItem icon={Icon && <Icon />} onClick={() => actions.openTool(view)}>
        {t("jobs.openTool")}
      </MenuItem>
      {view.canRerun && (
        <MenuItem icon={<Edit16Regular />} onClick={() => actions.openWithSettings(view)}>
          {t("jobs.openWithSettings")}
        </MenuItem>
      )}
      {view.subtasksFailed > 0 && (
        <MenuItem icon={<ArrowClockwise16Regular />} onClick={() => actions.retryFailed(view)}>
          {t("download.retryFailed", { count: view.subtasksFailed })}
        </MenuItem>
      )}
      {view.canRerun && !view.canRetry && (
        <MenuItem icon={<ArrowRepeatAll16Regular />} onClick={() => actions.rerun(view)}>
          {t("jobs.rerun")}
        </MenuItem>
      )}
      <MenuDivider />
      <MenuItem icon={<Delete16Regular />} onClick={() => actions.remove(view)}>
        {COPY.remove}
      </MenuItem>
    </MenuButton>
  );
}

function fileSide(t: TFunction, item: SubtaskAction): string {
  if (item.status === "done") return item.size ? formatBytes(item.size) : "";
  if (item.status === "running") return item.eta != null ? t("common.eta", { time: formatDuration(item.eta) }) : "";
  if (item.status === "error") return t("common.jobStatus.error");
  if (item.status === "pending") return t("jobs.pending");
  return "";
}

/** Files of a batch: the name, and its size, time left or state. */
export function BatchFiles({ items }: { items: SubtaskAction[] }) {
  const { t } = useTranslation();
  return (
    <ul className="pj-files">
      {items.map((item) => (
        <li key={String(item.id)} className={`pj-file is-${item.status}`}>
          <span className="pj-file-name ui-truncate" title={item.title}>
            {item.title}
          </span>
          <span className="pj-file-side">{fileSide(t, item)}</span>
          {item.error && <span className="pj-file-error">{item.error}</span>}
        </li>
      ))}
    </ul>
  );
}

export function SearchField({ panel, autoFocus }: { panel: JobPanelState; autoFocus?: boolean }) {
  const { t } = useTranslation();
  return (
    <label className="pj-search">
      <Search16Regular />
      <input
        autoFocus={autoFocus}
        placeholder={t("jobs.searchHistory")}
        aria-label={t("jobs.searchHistory")}
        value={panel.query}
        onChange={(e) => panel.setQuery(e.target.value)}
      />
    </label>
  );
}

export function PanelMenu({ panel }: { panel: JobPanelState }) {
  const { t } = useTranslation();
  if (!panel.canClear) return null;
  return (
    <MenuButton>
      <MenuItem icon={<Delete16Regular />} onClick={panel.clear}>
        {t("jobs.clearHistory")}
      </MenuItem>
    </MenuButton>
  );
}

export function CloseButton({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return <IconButton label={t("common.close")} icon={<Dismiss16Regular />} onClick={onClose} />;
}

/** Centred text of a list with nothing to show. */
export function EmptyList({ children }: { children: ReactNode }) {
  return <div className="pj-empty">{children}</div>;
}

export function NoMatches({ panel }: { panel: JobPanelState }) {
  const { t } = useTranslation();
  return panel.noMatches ? <EmptyList>{t("jobs.noHistoryMatches")}</EmptyList> : null;
}
