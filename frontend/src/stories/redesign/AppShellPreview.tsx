// Clean full-height app shell previews with NO redundant topbar tabs.
// Direction B (atelier / Dual-Rail) uses strict Group -> Items hierarchy:
//   - Left dark rail (56px): categories / groups ONLY
//   - Secondary sub-sidebar (224px): text-only tools inside the active group (no doubled icons)

import { useState, type ReactNode } from "react";
import {
  ALL_TOOLS,
  findTool,
  groupForTool,
  groupLabel,
  NAV_GROUPS,
  RECENT_TOOL_IDS,
  TOOL_GROUPS,
  toolHint,
  toolLabel,
  type GroupId,
  type ToolId,
} from "./catalog";
import { useRedesignCopy } from "./copy";
import {
  BrandMarkIcon,
  ChevronRightIcon,
  DownloadIcon,
  FileTextIcon,
  HomeIcon,
  ImageIcon,
  LayersIcon,
  MicIcon,
  PanelLeftIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  VideoIcon,
} from "./icons";
import { BentoHomePage, type DemoPageId } from "./pages/BentoHomePage";
import { CompressorGridPage } from "./pages/CompressorGridPage";
import { DownloaderGridPage } from "./pages/DownloaderGridPage";
import { TtsStudioGridPage } from "./pages/TtsStudioGridPage";
import { VideoConverterGridPage } from "./pages/VideoConverterGridPage";
import {
  BentoCard,
  BentoGrid,
  ProgressRing,
  RdButton,
  RdPathBar,
  RdSegmented,
  RdSwitch,
  RedesignRoot,
  type RedesignDensity,
  type RedesignDirection,
  type RedesignTheme,
} from "./primitives";

const GROUP_ICONS: Record<GroupId, ReactNode> = {
  home: <HomeIcon size={18} />,
  download: <DownloadIcon size={18} />,
  video: <VideoIcon size={18} />,
  image: <ImageIcon size={18} />,
  text: <MicIcon size={18} />,
  pdf: <FileTextIcon size={18} />,
  system: <LayersIcon size={18} />,
};

function SimpleToolGrid({ toolId, isPl }: { toolId: ToolId; isPl: boolean }) {
  const tool = findTool(toolId);
  const title = tool ? toolLabel(tool, isPl) : toolId;
  const hint = tool ? toolHint(tool, isPl) : "";

  return (
    <div className="rd-page-inner">
      <header className="rd-page-header">
        <div>
          <h1 className="rd-page-title rd-page-title-serif">{title}</h1>
          <p className="rd-page-sub">{hint}</p>
        </div>
      </header>

      <BentoGrid>
        <BentoCard colSpan={8} tone="dashed">
          <div
            className="rd-col"
            style={{
              alignItems: "center",
              justifyContent: "center",
              minHeight: 280,
              textAlign: "center",
              gap: 12,
            }}
          >
            <div className="rd-icon-badge" style={{ width: 42, height: 42 }}>
              <PlusIcon size={18} />
            </div>
            <div className="rd-col" style={{ gap: 4 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}>
                {isPl ? "Przeciągnij i upuść pliki tutaj" : "Drag and drop files here"}
              </span>
              <span className="rd-dim" style={{ fontSize: 12.5 }}>
                {isPl ? "lub wybierz je z dysku" : "or pick them from your computer"}
              </span>
            </div>
            <RdButton variant="secondary" size="md">
              {isPl ? "Wybierz pliki" : "Browse files"}
            </RdButton>
          </div>
        </BentoCard>

        <BentoCard colSpan={4} title={isPl ? "Eksport" : "Export"}>
          <div className="rd-col" style={{ gap: 6 }}>
            <span className="rd-slider-label">{isPl ? "Folder zapisu" : "Output folder"}</span>
            <RdPathBar path="D:\Media\Output" actionLabel={isPl ? "Zmień" : "Change"} />
          </div>
          <div style={{ marginTop: "auto" }}>
            <RdButton variant="primary" size="lg" block disabled>
              {isPl ? "Uruchom" : "Run"}
            </RdButton>
          </div>
        </BentoCard>
      </BentoGrid>
    </div>
  );
}

function renderActivePage(
  page: DemoPageId,
  isPl: boolean,
  onOpenTool: (id: ToolId) => void,
  onOpenGroup: (id: GroupId) => void,
) {
  switch (page) {
    case "home":
      return <BentoHomePage onOpenTool={onOpenTool} onOpenGroup={onOpenGroup} />;
    case "compressor":
      return <CompressorGridPage />;
    case "media_convert":
      return <VideoConverterGridPage />;
    case "download":
      return <DownloaderGridPage />;
    case "tts":
      return <TtsStudioGridPage />;
    default:
      return <SimpleToolGrid toolId={page} isPl={isPl} />;
  }
}

/* ---------- Direction A (Primary): Dual-Rail (Groups on left -> Text-only tools inside) ---------- */

function AtelierDualRail({
  activeGroup,
  activePage,
  onSelectGroup,
  onSelectTool,
}: {
  activeGroup: GroupId;
  activePage: DemoPageId;
  onSelectGroup: (group: GroupId) => void;
  onSelectTool: (tool: ToolId) => void;
}) {
  const copy = useRedesignCopy();
  const isPl = copy.isPl;
  const [query, setQuery] = useState("");

  const currentGroup = NAV_GROUPS.find((g) => g.id === activeGroup) ?? NAV_GROUPS[0];
  const trimmed = query.trim().toLowerCase();

  const visibleTools = trimmed
    ? ALL_TOOLS.filter((tool) => toolLabel(tool, isPl).toLowerCase().includes(trimmed))
    : activeGroup === "home"
      ? RECENT_TOOL_IDS.map(findTool).filter((tool): tool is NonNullable<typeof tool> => Boolean(tool))
      : currentGroup.tools;

  return (
    <div style={{ display: "flex", height: "100%", flexShrink: 0 }}>
      {/* Left rail: Groups / Categories ONLY */}
      <nav className="rd-rail" aria-label={copy.appName}>
        <button
          type="button"
          className="rd-rail-brand"
          title={copy.appName}
          aria-label={copy.appName}
          onClick={() => {
            setQuery("");
            onSelectGroup("home");
          }}
        >
          <BrandMarkIcon size={17} />
        </button>

        {NAV_GROUPS.map((group) => (
          <button
            key={group.id}
            type="button"
            className={`rd-rail-btn${activeGroup === group.id ? " is-active" : ""}`}
            title={groupLabel(group, isPl)}
            aria-label={groupLabel(group, isPl)}
            onClick={() => {
              setQuery("");
              onSelectGroup(group.id);
            }}
          >
            {GROUP_ICONS[group.id]}
            {group.id === "video" && <span className="rd-rail-dot" />}
          </button>
        ))}

        <div className="rd-rail-spacer" />

        <button type="button" className="rd-rail-btn" title={copy.nav.settings} aria-label={copy.nav.settings}>
          <SettingsIcon size={18} />
        </button>
      </nav>

      {/* Secondary panel: Tools inside the selected group ONLY (text-only rows, no doubled icons) */}
      <aside className="rd-sub-sidebar">
        <div className="rd-sub-header">
          <span className="rd-sub-title">
            {trimmed
              ? isPl
                ? "Wyniki"
                : "Search"
              : activeGroup === "home"
                ? copy.appName
                : groupLabel(currentGroup, isPl)}
          </span>
          {!trimmed && activeGroup !== "home" && (
            <span className="rd-nav-count">{currentGroup.tools.length}</span>
          )}
        </div>

        <div style={{ padding: "0 12px 12px", flexShrink: 0 }}>
          <div className="rd-sub-search">
            <SearchIcon size={13} />
            <input
              className="rd-sub-search-input"
              value={query}
              placeholder={copy.nav.search}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="rd-sidebar-scroll" style={{ paddingTop: 0 }}>
          <div className="rd-nav-group">
            {!trimmed && activeGroup === "home" && (
              <div className="rd-nav-label">{isPl ? "Ostatnio używane" : "Recent"}</div>
            )}
            {visibleTools.length > 0 ? (
              visibleTools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  className={`rd-sub-item${activePage === tool.id ? " is-active" : ""}`}
                  onClick={() => {
                    setQuery("");
                    onSelectTool(tool.id);
                  }}
                >
                  <span className="rd-sub-item-text">{toolLabel(tool, isPl)}</span>
                </button>
              ))
            ) : (
              <span className="rd-dim" style={{ fontSize: 12, padding: "6px 10px" }}>
                {isPl ? "Brak wyników" : "No matches"}
              </span>
            )}
          </div>
        </div>

        <div className="rd-sidebar-foot">
          <button type="button" className="rd-sub-foot-job" onClick={() => onSelectTool("media_convert")}>
            <ProgressRing size={16} percent={64} tone="sage" />
            <span className="rd-sub-item-text">studio_render_4k.mov</span>
            <span className="rd-nav-count">64%</span>
          </button>
        </div>
      </aside>
    </div>
  );
}

/* ---------- Direction B: Single Collapsible Sidebar (Clean) ---------- */

function CarbonSidebar({
  activePage,
  onSelectHome,
  onSelectTool,
}: {
  activePage: DemoPageId;
  onSelectHome: () => void;
  onSelectTool: (tool: ToolId) => void;
}) {
  const copy = useRedesignCopy();
  const isPl = copy.isPl;
  const [collapsed, setCollapsed] = useState(false);

  const primaryGroups = TOOL_GROUPS.slice(0, 4);

  return (
    <aside className={`rd-sidebar${collapsed ? " is-collapsed" : ""}`}>
      <div className="rd-sidebar-head">
        {!collapsed && (
          <div className="rd-brand">
            <div className="rd-brand-mark">
              <BrandMarkIcon size={15} />
            </div>
            <span className="rd-brand-name">{copy.appName}</span>
          </div>
        )}
        <RdButton
          variant="subtle"
          size="sm"
          iconOnly
          aria-label={collapsed ? copy.nav.expand : copy.nav.collapse}
          onClick={() => setCollapsed((c) => !c)}
        >
          <PanelLeftIcon size={15} />
        </RdButton>
      </div>

      <div className="rd-sidebar-scroll">
        <div className="rd-nav-group">
          <button
            type="button"
            className={`rd-nav-item${activePage === "home" ? " is-active" : ""}`}
            title={collapsed ? copy.nav.home : undefined}
            onClick={onSelectHome}
          >
            <HomeIcon size={16} />
            {!collapsed && <span className="rd-nav-item-text">{copy.nav.home}</span>}
          </button>
        </div>

        {primaryGroups.map((group) => (
          <div key={group.id} className="rd-nav-group">
            {!collapsed && <div className="rd-nav-label">{groupLabel(group, isPl)}</div>}
            {group.tools.slice(0, 2).map((tool) => (
              <button
                key={tool.id}
                type="button"
                className={`rd-nav-item${activePage === tool.id ? " is-active" : ""}`}
                title={collapsed ? toolLabel(tool, isPl) : undefined}
                onClick={() => onSelectTool(tool.id)}
              >
                {GROUP_ICONS[group.id]}
                {!collapsed && <span className="rd-nav-item-text">{toolLabel(tool, isPl)}</span>}
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="rd-sidebar-foot">
        <button type="button" className="rd-nav-item" title={collapsed ? copy.nav.settings : undefined}>
          <SettingsIcon size={16} />
          {!collapsed && <span className="rd-nav-item-text">{copy.nav.settings}</span>}
        </button>
      </div>
    </aside>
  );
}

/* ---------- Direction C: Tactile Workbench (Clean) ---------- */

function WorkbenchSidebar({
  activePage,
  onSelectHome,
  onSelectTool,
}: {
  activePage: DemoPageId;
  onSelectHome: () => void;
  onSelectTool: (tool: ToolId) => void;
}) {
  const copy = useRedesignCopy();
  const isPl = copy.isPl;
  const [tab, setTab] = useState<"tools" | "queue">("tools");
  const [pin1, setPin1] = useState(true);
  const [pin2, setPin2] = useState(false);

  const featuredIds: ToolId[] = ["compressor", "media_convert", "download", "tts"];

  return (
    <aside className="rd-workbench-sidebar">
      <div className="rd-workbench-head">
        <div className="rd-brand">
          <div className="rd-brand-mark" style={{ background: "#ffffff", color: "#141416" }}>
            <BrandMarkIcon size={15} />
          </div>
          <span className="rd-brand-name">{copy.appName}</span>
        </div>
        <button type="button" className="rd-workbench-search">
          <SearchIcon size={14} />
          <span className="rd-truncate">{copy.nav.search}</span>
        </button>
      </div>

      <div style={{ padding: "10px 12px 6px", flexShrink: 0 }}>
        <RdSegmented<"tools" | "queue">
          value={tab}
          onChange={setTab}
          options={[
            { value: "tools", label: copy.nav.tools },
            { value: "queue", label: copy.nav.queue },
          ]}
        />
      </div>

      <div className="rd-sidebar-scroll">
        {tab === "tools" ? (
          <div className="rd-nav-group">
            <button
              type="button"
              className={`rd-sub-item${activePage === "home" ? " is-active" : ""}`}
              onClick={onSelectHome}
            >
              <span className="rd-sub-item-text">{copy.nav.home}</span>
            </button>
            {featuredIds.map((id) => {
              const tool = findTool(id);
              if (!tool) return null;
              return (
                <button
                  key={tool.id}
                  type="button"
                  className={`rd-sub-item${activePage === tool.id ? " is-active" : ""}`}
                  onClick={() => onSelectTool(tool.id)}
                >
                  <span className="rd-sub-item-text">{toolLabel(tool, isPl)}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rd-col" style={{ gap: 6, padding: "2px 4px" }}>
            <button type="button" className="rd-sub-foot-job" onClick={() => onSelectTool("media_convert")}>
              <ProgressRing size={16} percent={64} tone="ink" />
              <span className="rd-sub-item-text">studio_render_4k.mov</span>
              <span className="rd-nav-count">64%</span>
            </button>
            <button type="button" className="rd-sub-foot-job" onClick={() => onSelectTool("download")}>
              <ProgressRing size={16} percent={47} tone="amber" />
              <span className="rd-sub-item-text">Keynote 4K</span>
              <span className="rd-nav-count">47%</span>
            </button>
          </div>
        )}

        <div className="rd-nav-group" style={{ gap: 8 }}>
          <div className="rd-nav-label">{copy.nav.pinnedWorkflows}</div>
          <div className="rd-pin-card">
            <div className="rd-pin-top">
              <span className="rd-pin-title">Foto → WebP 80%</span>
              <RdSwitch checked={pin1} onChange={setPin1} label="" />
            </div>
          </div>
          <div className="rd-pin-card">
            <div className="rd-pin-top">
              <span className="rd-pin-title">YT → Audio MP3</span>
              <RdSwitch checked={pin2} onChange={setPin2} label="" />
            </div>
          </div>
        </div>
      </div>

      <div className="rd-sidebar-foot">
        <button type="button" className="rd-sub-item">
          <span className="rd-sub-item-text">{copy.nav.settings}</span>
        </button>
      </div>
    </aside>
  );
}

/* ---------- Main AppShellPreview (Left-only breadcrumb topbar) ---------- */

export interface AppShellPreviewProps {
  theme: RedesignTheme;
  direction: RedesignDirection;
  initialPage?: DemoPageId;
  initialDensity?: RedesignDensity;
  customContent?: ReactNode;
  fullBleed?: boolean;
}

export function AppShellPreview({
  theme,
  direction,
  initialPage = "home",
  initialDensity = "comfortable",
  customContent,
  fullBleed = false,
}: AppShellPreviewProps) {
  const copy = useRedesignCopy();
  const [activePage, setActivePage] = useState<DemoPageId>(initialPage);
  const [activeGroup, setActiveGroup] = useState<GroupId>(
    initialPage === "home" ? "home" : groupForTool(initialPage),
  );

  const selectGroup = (group: GroupId) => {
    setActiveGroup(group);
    if (group === "home") {
      setActivePage("home");
      return;
    }
    const found = NAV_GROUPS.find((g) => g.id === group);
    if (found?.tools[0]) setActivePage(found.tools[0].id);
  };

  const selectTool = (tool: ToolId) => {
    setActivePage(tool);
    setActiveGroup(groupForTool(tool));
  };

  const selectHome = () => {
    setActivePage("home");
    setActiveGroup("home");
  };

  const activeTool = activePage === "home" ? undefined : findTool(activePage);
  const currentGroup =
    activePage === "home" ? undefined : NAV_GROUPS.find((g) => g.id === groupForTool(activePage));
  const showGroup = currentGroup && currentGroup.id !== "home";

  return (
    <RedesignRoot theme={theme} direction={direction} density={initialDensity}>
      <div className="rd-shell">
        {direction === "atelier" && (
          <AtelierDualRail
            activeGroup={activeGroup}
            activePage={activePage}
            onSelectGroup={selectGroup}
            onSelectTool={selectTool}
          />
        )}
        {direction === "carbon" && (
          <CarbonSidebar
            activePage={activePage}
            onSelectHome={selectHome}
            onSelectTool={selectTool}
          />
        )}
        {direction === "workbench" && (
          <WorkbenchSidebar
            activePage={activePage}
            onSelectHome={selectHome}
            onSelectTool={selectTool}
          />
        )}

        <main className="rd-workspace">
          <header className="rd-topbar">
            <div className="rd-topbar-left">
              <nav className="rd-breadcrumb" aria-label="Breadcrumb">
                <button
                  type="button"
                  onClick={selectHome}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "inherit",
                    font: "inherit",
                    cursor: "pointer",
                  }}
                >
                  {copy.appName}
                </button>
                <ChevronRightIcon size={13} />
                {activePage === "home" ? (
                  <span className="rd-breadcrumb-current">{copy.nav.home}</span>
                ) : (
                  <>
                    {showGroup && (
                      <>
                        <span>{groupLabel(currentGroup, copy.isPl)}</span>
                        <ChevronRightIcon size={13} />
                      </>
                    )}
                    <span className="rd-breadcrumb-current">
                      {activeTool ? toolLabel(activeTool, copy.isPl) : activePage}
                    </span>
                  </>
                )}
              </nav>
            </div>
          </header>
          <div
            className="rd-scroll"
            style={
              customContent != null && fullBleed
                ? { overflow: "hidden", display: "flex", flexDirection: "column" }
                : undefined
            }
          >
            {customContent != null
              ? customContent
              : renderActivePage(activePage, copy.isPl, selectTool, selectGroup)}
          </div>
        </main>
      </div>
    </RedesignRoot>
  );
}
