// Floating jobs panel next to the navigation: running jobs, then the finished ones by day.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MenuItem } from "@fluentui/react-components";
import { Delete16Regular, Dismiss16Regular, Search16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { confirm } from "../components/ConfirmDialog";
import { IconButton } from "../components/jobRow/IconButton";
import { MoreMenu } from "../components/jobRow/MoreMenu";
import { JobRow, SavedJobRow } from "../components/JobRow";
import { useNotify } from "../components/notify";
import { errorMessage } from "../lib/errors";
import { listedJobs, useJobs } from "../stores/jobs";
import { useUi } from "../stores/ui";
import { groupByDay, jobsList, searchJobs, type DayGroup, type ListedJob } from "./jobsList";

/** Search appears once the list is long enough to need it. */
const SEARCH_MIN = 6;

export function JobsPopup({ collapsed }: { collapsed: boolean }) {
  const open = useUi((s) => s.jobsPopupOpen);
  return open ? <JobsPanel collapsed={collapsed} /> : null;
}

function JobsPanel({ collapsed }: { collapsed: boolean }) {
  const { t, i18n } = useTranslation();
  const notify = useNotify();
  const setPopupOpen = useUi((s) => s.setJobsPopupOpen);
  const panelRef = useRef<HTMLElement>(null);

  const session = useJobs(useShallow(listedJobs));
  const history = useJobs((s) => s.history);
  const retried = useJobs((s) => s.retried);
  const clearHistory = useJobs((s) => s.clearHistory);

  const [search, setSearch] = useState<{ query: string; minHeight: number } | null>(null);
  const query = search?.query ?? "";
  const { active, finished } = useMemo(() => jobsList(session, history, retried), [session, history, retried]);
  const shownActive = useMemo(() => searchJobs(t, active, query), [t, active, query]);
  const days = useMemo(() => groupByDay(searchJobs(t, finished, query)), [t, finished, query]);
  const count = active.length + finished.length;

  const close = useCallback(() => setPopupOpen(false), [setPopupOpen]);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panelRef.current?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  useEffect(() => {
    // Menus and dialogs opened from the panel render in Fluent portals outside it and close on their own.
    const inPortal = (target: EventTarget | null) => target instanceof Element && !!target.closest("[data-portal-node]");
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !inPortal(e.target)) close();
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element;
      // The navigation button toggles the panel itself; closing here too would reopen it.
      if (panelRef.current?.contains(target) || target.closest("[data-jobs-trigger]") || inPortal(target)) return;
      close();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [close]);

  // The panel keeps its height while searching, so it does not jump with the number of matches.
  const toggleSearch = () =>
    setSearch(search ? null : { query: "", minHeight: panelRef.current?.offsetHeight ?? 0 });

  const askClear = async () => {
    const ok = await confirm({
      title: t("jobs.clearHistoryTitle"),
      body: t("jobs.clearHistoryBody"),
      confirmLabel: t("jobs.clearHistory"),
      danger: true,
    });
    if (ok) clearHistory().catch((err) => notify.error(errorMessage(t, err)));
  };

  const dayLabel = ({ day, date }: DayGroup<ListedJob>) => {
    if (day === "today" || day === "yesterday") return t(`jobs.${day}`);
    const year = date.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
    return new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "long", year }).format(date);
  };

  const renderRows = (items: ListedJob[]) => (
    <ul>
      {items.map((item) =>
        item.live ? (
          <JobRow key={item.id} job={item.live} entry={item.entry} onNavigate={close} />
        ) : (
          <SavedJobRow key={item.id} entry={item.entry} onNavigate={close} />
        ),
      )}
    </ul>
  );

  return (
    <section
      ref={panelRef}
      className={`app-jobs${collapsed ? " is-collapsed" : ""}`}
      style={search ? { minHeight: search.minHeight } : undefined}
      tabIndex={-1}
      role="dialog"
      aria-label={t("jobs.title")}
    >
      <header className="app-jobs-head">
        {search ? (
          <input
            className="app-jobs-search"
            autoFocus
            placeholder={t("jobs.searchHistory")}
            aria-label={t("jobs.searchHistory")}
            value={search.query}
            onChange={(e) => setSearch({ ...search, query: e.target.value })}
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              e.stopPropagation();
              setSearch(null);
              panelRef.current?.focus();
            }}
          />
        ) : (
          <h2>{t("jobs.title")}</h2>
        )}
        {(search || count >= SEARCH_MIN) && (
          <IconButton
            label={t("jobs.searchHistory")}
            icon={<Search16Regular />}
            pressed={!!search}
            onClick={toggleSearch}
          />
        )}
        {finished.length > 0 && (
          <MoreMenu>
            <MenuItem icon={<Delete16Regular />} onClick={askClear}>
              {t("jobs.clearHistory")}
            </MenuItem>
          </MoreMenu>
        )}
        <IconButton label={t("common.close")} icon={<Dismiss16Regular />} onClick={close} />
      </header>
      {count === 0 ? (
        <p className="app-jobs-empty">{t("jobs.empty")}</p>
      ) : (
        <div className="app-jobs-scroll">
          {shownActive.length === 0 && days.length === 0 && (
            <p className="app-jobs-empty">{t("jobs.noHistoryMatches")}</p>
          )}
          {shownActive.length > 0 && renderRows(shownActive)}
          {days.map((group) => (
            <section key={group.day}>
              <h3>{dayLabel(group)}</h3>
              {renderRows(group.entries)}
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
