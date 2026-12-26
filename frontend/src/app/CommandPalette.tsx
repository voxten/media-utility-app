// Ctrl+K quick switcher: tools, pages and a few app actions, fully keyboard driven.

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogSurface } from "@fluentui/react-components";
import {
  DarkTheme24Regular,
  Home24Regular,
  LocalLanguage24Regular,
  News24Regular,
  Settings24Regular,
  TaskListLtr24Regular,
  type FluentIcon,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { showWhatsNew } from "../components/WhatsNewDialog";
import { SearchIcon } from "../design/icons";
import { navigate } from "../lib/router";
import { useSettings } from "../stores/settings";
import { useUi } from "../stores/ui";
import { TOOL_RAIL_GROUPS, toolsInRailGroup } from "./tools";

interface Command {
  id: string;
  title: string;
  /** Heading the command is listed under. */
  group?: string;
  icon: FluentIcon;
  keywords: string;
  run: () => void;
}

export function CommandPalette() {
  const { t } = useTranslation();
  const open = useUi((s) => s.paletteOpen);
  const setOpen = useUi((s) => s.setPaletteOpen);
  const setJobsPopupOpen = useUi((s) => s.setJobsPopupOpen);
  const settings = useSettings((s) => s.settings);
  const update = useSettings((s) => s.update);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const commands = useMemo<Command[]>(() => {
    const go = (route: string) => () => navigate(route);
    const nextTheme = settings?.theme === "dark" ? "light" : settings?.theme === "light" ? "system" : "dark";
    const app = t("settings.about");
    const nextLang = settings?.language === "pl" ? "en" : "pl";
    return [
      { id: "home", title: t("nav.home"), icon: Home24Regular, keywords: "home start", run: go("home") },
      ...TOOL_RAIL_GROUPS.flatMap((group) =>
        toolsInRailGroup(group.id).map((tool) => ({
          id: tool.id,
          title: t(`tools.${tool.id}.name`),
          group: t(group.labelKey),
          icon: tool.icon,
          keywords: `${tool.id} ${t(`tools.${tool.id}.description`)}`,
          run: go(tool.id),
        })),
      ),
      { id: "settings", title: t("nav.settings"), group: app, icon: Settings24Regular, keywords: "settings ustawienia", run: go("settings") },
      { id: "jobs", title: t("palette.showJobs"), group: app, icon: TaskListLtr24Regular, keywords: "jobs zadania tasks", run: () => setJobsPopupOpen(true) },
      { id: "whatsNew", title: t("whatsNew.title"), group: app, icon: News24Regular, keywords: "changelog what's new co nowego zmiany wersja version", run: showWhatsNew },
      {
        id: "theme",
        title: t("palette.theme", { theme: t(`settings.themes.${nextTheme}`) }),
        group: app,
        icon: DarkTheme24Regular,
        keywords: "theme motyw dark light ciemny jasny",
        run: () => update({ theme: nextTheme }),
      },
      {
        id: "language",
        title: t("palette.language", { language: nextLang === "pl" ? "Polski" : "English" }),
        group: app,
        icon: LocalLanguage24Regular,
        keywords: "language język polski english",
        run: () => update({ language: nextLang }),
      },
    ];
  }, [t, settings?.theme, settings?.language, setJobsPopupOpen, update]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    const named = commands.filter((c) => c.title.toLowerCase().includes(q));
    const related = commands.filter((c) => !named.includes(c) && `${c.group ?? ""} ${c.keywords}`.toLowerCase().includes(q));
    return [...named, ...related];
  }, [commands, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);
  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = (command: Command | undefined) => {
    if (!command) return;
    setOpen(false);
    command.run();
  };

  return (
    <Dialog open={open} onOpenChange={(_, d) => setOpen(d.open)}>
      <DialogSurface className="ui-pick-dialog is-palette" aria-label={t("palette.title")}>
        <div className="ui-pick-search">
          <SearchIcon size={18} />
          <input
            autoFocus
            placeholder={t("palette.placeholder")}
            aria-label={t("palette.placeholder")}
            role="combobox"
            aria-expanded
            aria-controls="palette-list"
            aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(results.length - 1, a + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(results[active]);
              }
            }}
          />
        </div>
        <div className="ui-pick-list" ref={listRef} role="listbox" id="palette-list">
          {results.length === 0 && <p className="ui-pick-empty">{t("palette.noResults")}</p>}
          {results.map((c, i) => (
            <Fragment key={c.id}>
              {!query.trim() && c.group && c.group !== results[i - 1]?.group && <h3 role="presentation">{c.group}</h3>}
              <div
                id={`palette-${c.id}`}
                data-index={i}
                role="option"
                aria-selected={i === active}
                className={`ui-pick${i === active ? " is-active" : ""}`}
                onMouseMove={() => setActive(i)}
                onClick={() => run(c)}
              >
                <c.icon />
                <span className="ui-truncate">{c.title}</span>
              </div>
            </Fragment>
          ))}
        </div>
      </DialogSurface>
    </Dialog>
  );
}
