// Proposal B: a sheet over the full height of the window, next to the navigation. Large pictures, full names
// and buttons with words that are always visible.

import { useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { UiButton } from "../../../design/controls";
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

/** Files of a batch shown before the rest is asked for. */
const FILES_SHOWN = 3;

function SheetFiles({ view }: { view: JobView }) {
  const [all, setAll] = useState(false);
  const important = view.subtasks.filter((item) => item.status === "running" || item.status === "error");
  const short = (important.length > 0 ? important : view.subtasks).slice(0, FILES_SHOWN);
  return (
    <div className="pj-item-files">
      <BatchFiles items={all ? view.subtasks : short} />
      {view.subtasks.length > short.length && (
        <button type="button" className="pj-link" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? COPY.collapse : COPY.expand}
        </button>
      )}
    </div>
  );
}

function itemFacts(t: TFunction, view: JobView): string {
  if (view.phase === "queued") return t("jobs.pending");
  if (view.phase === "running") {
    return view.subtasks.length
      ? t("jobs.summary.itemsOf", { done: view.subtasksDone, total: view.subtasks.length })
      : view.stage;
  }
  if (view.phase === "cancelled") return t("common.jobStatus.cancelled");
  return view.missing ? t("jobs.outputMissing") : facts(...view.summary);
}

export function SheetRow({ view, actions }: { view: JobView; actions: JobActions }) {
  const { t } = useTranslation();
  return (
    <li className={`pj-item is-${view.phase}`}>
      <div className="pj-item-head">
        <JobPicture view={view} />
        <div className="pj-item-main">
          <span className="pj-item-name" title={view.name}>
            {view.name}
          </span>
          {!view.error && <span className="pj-item-facts">{itemFacts(t, view)}</span>}
        </div>
      </div>
      {view.error && <p className="pj-item-error">{view.error}</p>}
      {view.phase === "running" && (
        <div className="pj-item-progress">
          <ProgressTrack view={view} />
          {view.percent != null && (
            <div className="pj-item-numbers">
              <span>{view.timeLeft}</span>
              <span>{view.percent}%</span>
            </div>
          )}
        </div>
      )}
      {view.subtasks.length > 0 && <SheetFiles view={view} />}
      <div className="pj-item-foot">
        {isActive(view) ? (
          <>
            <UiButton size="sm" variant="ghost" onClick={() => actions.cancel(view)}>
              {t("common.cancel")}
            </UiButton>
            <span className="pj-item-end">{facts(view.bytes, view.speed)}</span>
          </>
        ) : (
          <>
            {view.canRetry && (
              <UiButton size="sm" variant="ghost" onClick={() => actions.retry(view)}>
                {t("jobs.retry")}
              </UiButton>
            )}
            {view.openPath && (
              <UiButton size="sm" variant="ghost" onClick={() => actions.open(view)}>
                {COPY.open}
              </UiButton>
            )}
            {view.revealPath && (
              <UiButton size="sm" variant="ghost" onClick={() => actions.reveal(view)}>
                {t("common.showInFolder")}
              </UiButton>
            )}
            <MoreMenu view={view} actions={actions} />
            <span className="pj-item-end">{view.time}</span>
          </>
        )}
      </div>
    </li>
  );
}

export function SheetItem({ job, actions }: { job: JobState; actions: JobActions }) {
  return <SheetRow view={useJobView(job)} actions={actions} />;
}

export function SheetPanel({ panel, onClose }: { panel: JobPanelState; onClose: () => void }) {
  const { t } = useTranslation();
  const renderItems = (views: JobView[]) => (
    <ul className="pj-items">
      {views.map((view) => (
        <SheetRow key={view.id} view={view} actions={panel.actions} />
      ))}
    </ul>
  );

  return (
    <section className="pj-panel pj-sheet" role="dialog" aria-label={t("jobs.title")}>
      <header className="pj-head">
        <h2>{t("jobs.title")}</h2>
        <PanelMenu panel={panel} />
        <CloseButton onClose={onClose} />
      </header>
      {panel.empty ? (
        <EmptyList>{COPY.empty}</EmptyList>
      ) : (
        <>
          <div className="pj-sheet-search">
            <SearchField panel={panel} />
          </div>
          <div className="pj-scroll">
            <NoMatches panel={panel} />
            {panel.active.length > 0 && renderItems(panel.active)}
            {panel.days.map((day) => (
              <section key={day.label}>
                <h3 className="pj-day">{day.label}</h3>
                {renderItems(day.jobs)}
              </section>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
