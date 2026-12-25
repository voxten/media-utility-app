// Proposal C: a wide window with a dense list on the left and everything about the chosen job on the right.

import { useState, type ReactNode } from "react";
import {
  ArrowClockwise16Regular,
  ArrowRight16Regular,
  Clock16Regular,
  ErrorCircle16Regular,
  FolderOpen16Regular,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { UiButton } from "../../../design/controls";
import { ProgressRing } from "../../../design/ProgressRing";
import { dirName, formatDuration } from "../../../lib/format";
import type { JobState } from "../../../stores/jobs";
import { COPY } from "./copy";
import { isActive, useJobView, type JobActions, type JobPanelState, type JobView } from "./jobView";
import {
  BatchFiles,
  CloseButton,
  EmptyList,
  facts,
  JobPicture,
  MoreMenu,
  NoMatches,
  PanelMenu,
  ProgressTrack,
  SearchField,
} from "./parts";

function RowMark({ view }: { view: JobView }) {
  const { Icon } = view;
  if (view.phase === "running") {
    return <ProgressRing size={16} percent={view.percent ?? 0} indeterminate={view.percent == null} tone="sage" />;
  }
  if (view.phase === "queued") return <Clock16Regular />;
  if (view.phase === "error") return <ErrorCircle16Regular />;
  return Icon ? <Icon /> : null;
}

interface SplitRowProps {
  view: JobView;
  selected: boolean;
  onSelect: () => void;
}

export function SplitRow({ view, selected, onSelect }: SplitRowProps) {
  const { t } = useTranslation();
  const side = {
    queued: t("jobs.pending"),
    running: view.timeLeft,
    error: t("common.jobStatus.error"),
    cancelled: t("common.jobStatus.cancelled"),
    done: view.time,
  }[view.phase];
  return (
    <li>
      <button
        type="button"
        className={`pj-line is-${view.phase}${selected ? " is-selected" : ""}`}
        aria-current={selected}
        title={view.name}
        onClick={onSelect}
      >
        <span className="pj-line-mark">
          <RowMark view={view} />
        </span>
        <span className="pj-line-name ui-truncate">{view.name}</span>
        <span className="pj-line-side">{side}</span>
      </button>
    </li>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="pj-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function SplitDetails({ view, actions }: { view: JobView; actions: JobActions }) {
  const { t } = useTranslation();
  const active = isActive(view);
  const folder = view.revealPath && (view.openPath ? dirName(view.revealPath) : view.revealPath);
  const took = !active && view.finishedAt != null ? formatDuration(view.finishedAt - view.startedAt) : "";

  return (
    <article className="pj-details">
      <div className="pj-details-scroll">
        <div className="pj-details-head">
          <JobPicture view={view} />
          <h3>{view.name}</h3>
        </div>
        {view.phase === "running" && (
          <div className="pj-details-progress">
            <ProgressTrack view={view} />
            {view.percent != null && <span>{view.percent}%</span>}
          </div>
        )}
        {view.error && <p className="pj-details-error">{view.error}</p>}
        <dl className="pj-facts">
          <Fact label={COPY.stage}>{view.phase === "running" && view.stage}</Fact>
          <Fact label={COPY.downloaded}>{view.bytes}</Fact>
          <Fact label={COPY.speed}>{view.speed}</Fact>
          <Fact label={COPY.result}>{view.missing ? t("jobs.outputMissing") : facts(...view.summary)}</Fact>
          <Fact label={COPY.tool}>{view.toolName}</Fact>
          <Fact label={COPY.source}>{view.source}</Fact>
          <Fact label={COPY.folder}>{folder}</Fact>
          <Fact label={COPY.took}>{took}</Fact>
        </dl>
        {view.subtasks.length > 0 && <BatchFiles items={view.subtasks} />}
      </div>
      <footer className="pj-details-foot">
        {active && (
          <UiButton size="sm" onClick={() => actions.cancel(view)}>
            {t("common.cancel")}
          </UiButton>
        )}
        {view.canRetry && (
          <UiButton size="sm" variant="primary" onClick={() => actions.retry(view)}>
            <ArrowClockwise16Regular />
            {t("jobs.retry")}
          </UiButton>
        )}
        {view.openPath && (
          <UiButton size="sm" variant="primary" onClick={() => actions.open(view)}>
            {t("jobs.openFile")}
          </UiButton>
        )}
        {view.revealPath && (
          <UiButton size="sm" onClick={() => actions.reveal(view)}>
            <FolderOpen16Regular />
            {t("common.showInFolder")}
          </UiButton>
        )}
        {view.sendPaths.length > 0 && (
          <UiButton size="sm" onClick={() => actions.send(view)}>
            <ArrowRight16Regular />
            {t("transfer.sendTo")}
          </UiButton>
        )}
        {!active && <MoreMenu view={view} actions={actions} sendShown />}
      </footer>
    </article>
  );
}

const keepSelection = () => undefined;

export function SplitItem({ job, actions }: { job: JobState; actions: JobActions }) {
  const view = useJobView(job);
  return (
    <div className="pj-split-item">
      <ul className="pj-lines">
        <SplitRow view={view} selected onSelect={keepSelection} />
      </ul>
      <SplitDetails view={view} actions={actions} />
    </div>
  );
}

export function SplitPanel({ panel, onClose }: { panel: JobPanelState; onClose: () => void }) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<string | null>(null);
  const all = [...panel.active, ...panel.days.flatMap((day) => day.jobs)];
  const selected = all.find((view) => view.id === chosen) ?? all[0];

  const renderLines = (views: JobView[]) => (
    <ul className="pj-lines">
      {views.map((view) => (
        <SplitRow key={view.id} view={view} selected={view === selected} onSelect={() => setChosen(view.id)} />
      ))}
    </ul>
  );

  return (
    <section className="pj-panel pj-split" role="dialog" aria-label={t("jobs.title")}>
      <header className="pj-head">
        <h2>{t("jobs.title")}</h2>
        {!panel.empty && <SearchField panel={panel} />}
        <PanelMenu panel={panel} />
        <CloseButton onClose={onClose} />
      </header>
      {panel.empty ? (
        <EmptyList>{COPY.empty}</EmptyList>
      ) : (
        <div className="pj-split-body">
          <div className="pj-scroll">
            <NoMatches panel={panel} />
            {panel.active.length > 0 && renderLines(panel.active)}
            {panel.days.map((day) => (
              <section key={day.label}>
                <h3 className="pj-day">{day.label}</h3>
                {renderLines(day.jobs)}
              </section>
            ))}
          </div>
          {selected && <SplitDetails key={selected.id} view={selected} actions={panel.actions} />}
        </div>
      )}
    </section>
  );
}
