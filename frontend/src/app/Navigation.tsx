// Dual-Rail navigation:
//   - Left dark icon rail (56px): categories / groups ONLY (+ expand & jobs when collapsed)
//   - Collapsible secondary panel (248px): concrete items inside the active group, each with its own icon

import { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import {
  CpuIcon,
  DownloadIcon,
  FileTextIcon,
  FolderIcon,
  HomeIcon,
  ImageIcon,
  LayersIcon,
  MicIcon,
  PackageIcon,
  PaletteIcon,
  PanelLeftIcon,
  SearchIcon,
  SettingsIcon,
  VideoIcon,
} from "../design/icons";
import { navigate } from "../lib/router";
import { listedJobs, useJobs } from "../stores/jobs";
import { useRecentTools } from "../stores/recentTools";
import { useUi, type SettingsTab } from "../stores/ui";
import { JobsButton } from "./JobsButton";
import { SETTINGS_TABS } from "./settingsTabs";
import {
  RAIL_GROUPS,
  railGroupForRoute,
  toolById,
  toolForJob,
  toolsInRailGroup,
  type RailGroupId,
  type ToolDefinition,
} from "./tools";

const GROUP_ICONS: Record<RailGroupId, ReactNode> = {
  home: <HomeIcon size={18} />,
  download: <DownloadIcon size={18} />,
  video: <VideoIcon size={18} />,
  image: <ImageIcon size={18} />,
  text: <MicIcon size={18} />,
  pdf: <FileTextIcon size={18} />,
  system: <LayersIcon size={18} />,
};

const FALLBACK_RECENT = ["image_tools", "download", "media_convert", "tts"];

const SETTINGS_TAB_ICONS: Record<SettingsTab, ReactNode> = {
  general: <PaletteIcon size={17} />,
  files: <FolderIcon size={17} />,
  performance: <CpuIcon size={17} />,
  dependencies: <PackageIcon size={17} />,
};

interface NavigationProps {
  route: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Navigation({ route, collapsed, onToggleCollapse }: NavigationProps) {
  const { t } = useTranslation();
  const paletteOpen = useUi((s) => s.paletteOpen);
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);
  const settingsTab = useUi((s) => s.settingsTab);
  const setSettingsTab = useUi((s) => s.setSettingsTab);
  const recentIds = useRecentTools((s) => s.ids);

  const jobs = useJobs(useShallow(listedJobs));
  const runningGroups = useMemo(() => {
    const groups = new Set<RailGroupId>();
    for (const job of jobs) {
      if (job.status !== "running") continue;
      const tool = toolForJob(job.kind);
      if (tool) groups.add(railGroupForRoute(tool.id));
    }
    return groups;
  }, [jobs]);

  const isSettings = route === "settings";
  const activeGroup: RailGroupId | null = isSettings ? null : railGroupForRoute(route);
  const groupDef = activeGroup ? RAIL_GROUPS.find((g) => g.id === activeGroup) : undefined;
  const groupTools = useMemo(() => (activeGroup ? toolsInRailGroup(activeGroup) : []), [activeGroup]);

  const recentTools = useMemo(() => {
    const source = recentIds.length > 0 ? recentIds : FALLBACK_RECENT;
    return source
      .map(toolById)
      .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool))
      .slice(0, 5);
  }, [recentIds]);

  const handleGroupClick = (groupId: RailGroupId) => {
    if (groupId === "home") {
      navigate("home");
      return;
    }
    if (activeGroup === groupId) return;
    const first = toolsInRailGroup(groupId)[0];
    if (first) navigate(first.id);
  };

  const headerTitle = isSettings
    ? t("nav.settings")
    : activeGroup === "home"
      ? t("app.name")
      : groupDef
        ? t(groupDef.labelKey)
        : t("app.name");

  const renderToolRow = (tool: ToolDefinition) => {
    const Icon = tool.icon;
    const isActive = route === tool.id;
    return (
      <button
        key={tool.id}
        type="button"
        className={`app-sub-item${isActive ? " is-active" : ""}`}
        aria-current={isActive ? "page" : undefined}
        onClick={() => navigate(tool.id)}
      >
        <span className="app-sub-item-icon" aria-hidden="true">
          <Icon />
        </span>
        <span className="app-sub-item-text">{t(`tools.${tool.id}.name`)}</span>
      </button>
    );
  };

  return (
    <div style={{ display: "flex", height: "100%", flexShrink: 0 }}>
      {/* Left dark icon rail: categories / groups ONLY */}
      <nav className="app-rail" aria-label={t("app.name")}>
        <button
          type="button"
          className="app-rail-brand"
          title={t("app.name")}
          aria-label={t("app.name")}
          onClick={() => handleGroupClick("home")}
        >
          <img src="./app.png" alt="" />
        </button>

        <button
          type="button"
          className="app-rail-btn"
          title={collapsed ? t("nav.expand") : t("nav.collapse")}
          aria-label={collapsed ? t("nav.expand") : t("nav.collapse")}
          aria-expanded={!collapsed}
          onClick={onToggleCollapse}
        >
          <PanelLeftIcon size={18} />
        </button>

        <div className="app-rail-divider" />

        {RAIL_GROUPS.map((group) => {
          const label = t(group.labelKey);
          const isActive = activeGroup === group.id;
          return (
            <button
              key={group.id}
              type="button"
              className={`app-rail-btn${isActive ? " is-active" : ""}`}
              title={label}
              aria-label={label}
              aria-current={isActive ? "true" : undefined}
              onClick={() => handleGroupClick(group.id)}
            >
              {GROUP_ICONS[group.id]}
              {runningGroups.has(group.id) && <span className="app-rail-dot" />}
            </button>
          );
        })}

        <div className="app-rail-spacer" />

        {collapsed && (
          <button
            type="button"
            className={`app-rail-btn${paletteOpen ? " is-active" : ""}`}
            title={`${t("palette.title")} (Ctrl+K)`}
            aria-label={t("palette.title")}
            onClick={() => setPaletteOpen(true)}
          >
            <SearchIcon size={18} />
          </button>
        )}

        {collapsed && <JobsButton compact />}

        <button
          type="button"
          className={`app-rail-btn${isSettings ? " is-active" : ""}`}
          title={t("nav.settings")}
          aria-label={t("nav.settings")}
          aria-current={isSettings ? "page" : undefined}
          onClick={() => navigate("settings")}
        >
          <SettingsIcon size={18} />
        </button>
      </nav>

      {/* Collapsible secondary panel: concrete items with their own icons */}
      <aside className={`app-sub-sidebar${collapsed ? " is-collapsed" : ""}`} aria-hidden={collapsed}>
        <div className="app-sub-sidebar-inner">
          <div className="app-sub-header">
            <div className="app-sub-header-left">
              <span className="app-sub-title">{headerTitle}</span>
            </div>
          </div>

        <div className="app-sub-search-wrap">
          <button
            type="button"
            className="app-sub-search-btn"
            aria-label={`${t("palette.title")} (Ctrl+K)`}
            onClick={() => setPaletteOpen(true)}
          >
            <SearchIcon size={15} />
            <span className="app-sub-search-text">{t("palette.title")}</span>
            <kbd className="app-sub-kbd">Ctrl+K</kbd>
          </button>
        </div>

        <div className="app-sub-list">
          {isSettings ? (
            SETTINGS_TABS.map((tab) => {
              const isActive = settingsTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  className={`app-sub-item${isActive ? " is-active" : ""}`}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setSettingsTab(tab.id)}
                >
                  <span className="app-sub-item-icon" aria-hidden="true">
                    {SETTINGS_TAB_ICONS[tab.id]}
                  </span>
                  <span className="app-sub-item-text">{t(tab.labelKey)}</span>
                </button>
              );
            })
          ) : activeGroup === "home" ? (
            <>
              <div className="app-sub-label">{t("home.recentTools")}</div>
              {recentTools.map((tool) => renderToolRow(tool))}
            </>
          ) : (
            groupTools.map((tool) => renderToolRow(tool))
          )}
        </div>

        <div className="app-sub-foot">
          <JobsButton />
        </div>
        </div>
      </aside>
    </div>
  );
}
