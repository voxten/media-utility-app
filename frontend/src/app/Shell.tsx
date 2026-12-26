import { lazy, Suspense, useEffect, useState, type ComponentType, type LazyExoticComponent } from "react";
import { useTranslation } from "react-i18next";
import { makeStyles, Spinner, Toaster, tokens } from "@fluentui/react-components";
import { ConfirmHost } from "../components/ConfirmDialog";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { EngineUpdateHost } from "../components/EngineUpdateHost";
import { DropOverlay } from "../components/DropOverlay";
import { useClipboardLinks } from "../lib/clipboardLink";
import { FilePreviewHost } from "../components/FilePreview";
import { TransferModal } from "../components/TransferModal";
import { WhatsNewHost } from "../components/WhatsNewDialog";
import { TOASTER_ID } from "../components/notify";
import { navigate, useRoute } from "../lib/router";
import { useRecentTools } from "../stores/recentTools";
import { useUi } from "../stores/ui";
import { ChevronRightIcon } from "../design/icons";
import { CommandPalette } from "./CommandPalette";
import { JobsPopup } from "./JobsPopup";
import { Navigation } from "./Navigation";
import { settingsTabDef } from "./settingsTabs";
import { RAIL_GROUPS, railGroupForRoute, toolById } from "./tools";
import { useJobNotifications } from "./useJobNotifications";
import { useTaskbarProgress } from "./useTaskbarProgress";

const HomePage = lazy(() => import("../features/home/HomePage"));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage"));

const TOOL_PAGES: Record<string, LazyExoticComponent<ComponentType>> = {
  image_tools: lazy(() => import("../features/image_tools/ImageToolsPage")),
  rembg: lazy(() => import("../features/rembg/RemBgPage")),
  upscale: lazy(() => import("../features/upscale/UpscalePage")),
  pdf: lazy(() => import("../features/pdf/PdfPage")),
  pdf_compress: lazy(() => import("../features/pdf/PdfCompressPage")),
  pdf_split: lazy(() => import("../features/pdf/PdfSplitPage")),
  pdf_convert: lazy(() => import("../features/pdf/PdfConvertPage")),
  pdf_extract: lazy(() => import("../features/pdf/PdfExtractPage")),
  duplicates: lazy(() => import("../features/duplicates/DuplicatesPage")),
  tts: lazy(() => import("../features/tts/TtsPage")),
  transcribe: lazy(() => import("../features/transcribe/TranscribePage")),
  ocr: lazy(() => import("../features/ocr/OcrPage")),
  download: lazy(() => import("../features/download/DownloadPage")),
  instagram: lazy(() => import("../features/instagram/InstagramPage")),
  montage: lazy(() => import("../features/montage/MontagePage")),
  video_sync: lazy(() => import("../features/video_sync/VideoSyncPage")),
  video_to_gif: lazy(() => import("../features/gif/VideoToGifPage")),
  media_convert: lazy(() => import("../features/media_convert/MediaConvertPage")),
  gif_editor: lazy(() => import("../features/gif/GifEditorPage")),
  watermark: lazy(() => import("../features/watermark/WatermarkPage")),
  progress: lazy(() => import("../features/progress/ProgressPage")),
};

const useStyles = makeStyles({
  loading: { height: "100%", display: "grid", placeItems: "center" },
  page: {
    height: "100%",
    animationName: { from: { opacity: 0, transform: "translateY(8px)" }, to: { opacity: 1, transform: "none" } },
    animationDuration: tokens.durationFast,
    animationTimingFunction: tokens.curveDecelerateMid,
  },
});

function PageForRoute({ route, navCollapsed }: { route: string; navCollapsed: boolean }) {
  if (route === "home") return <HomePage />;
  if (route === "settings") return <SettingsPage navCollapsed={navCollapsed} />;
  const ToolPage = TOOL_PAGES[route];
  return ToolPage ? <ToolPage /> : <HomePage />;
}

const NAV_COLLAPSED_KEY = "nav-collapsed";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(NAV_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function Shell() {
  const styles = useStyles();
  const { t } = useTranslation();
  const route = useRoute();
  const settingsTab = useUi((s) => s.settingsTab);
  const [collapsed, setCollapsed] = useState(readCollapsed);

  useEffect(() => {
    try {
      localStorage.setItem(NAV_COLLAPSED_KEY, collapsed ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  }, [collapsed]);

  useJobNotifications(route);
  useTaskbarProgress();
  useClipboardLinks();

  useEffect(() => {
    if (toolById(route)) useRecentTools.getState().remember(route);
  }, [route]);

  // Ctrl+K anywhere opens the command palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        useUi.getState().setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const activeTool = toolById(route);
  const isHome = route === "home" || (route !== "settings" && !activeTool);
  const activeGroup = activeTool ? RAIL_GROUPS.find((g) => g.id === railGroupForRoute(route)) : undefined;

  return (
    <div className="app-shell">
      <Navigation route={route} collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)} />
      <main className="app-workspace">
        <header className="app-topbar">
          <nav className="app-breadcrumb" aria-label="Breadcrumb">
            {isHome ? (
              <span>{t("app.name")}</span>
            ) : (
              <button type="button" className="app-breadcrumb-link" onClick={() => navigate("home")}>
                {t("app.name")}
              </button>
            )}
            <span className="app-breadcrumb-sep" aria-hidden="true">
              <ChevronRightIcon size={13} />
            </span>
            {isHome ? (
              <span className="app-breadcrumb-current">{t("nav.home")}</span>
            ) : route === "settings" ? (
              <>
                <span>{t("nav.settings")}</span>
                <span className="app-breadcrumb-sep" aria-hidden="true">
                  <ChevronRightIcon size={13} />
                </span>
                <span className="app-breadcrumb-current">{t(settingsTabDef(settingsTab).labelKey)}</span>
              </>
            ) : (
              <>
                {activeGroup && activeGroup.id !== "home" && (
                  <>
                    <span>{t(activeGroup.labelKey)}</span>
                    <span className="app-breadcrumb-sep" aria-hidden="true">
                      <ChevronRightIcon size={13} />
                    </span>
                  </>
                )}
                <span className="app-breadcrumb-current">{t(`tools.${activeTool!.id}.name`)}</span>
              </>
            )}
          </nav>
        </header>
        <div className="app-workspace-body">
          <Suspense
            fallback={
              <div className={styles.loading}>
                <Spinner />
              </div>
            }
          >
            <div key={route} className={styles.page}>
              <ErrorBoundary
                actions={(reset) => [
                  { label: t("errors.retry"), onClick: reset },
                  ...(route === "home" ? [] : [{ label: t("errors.goHome"), onClick: () => navigate("home") }]),
                ]}
              >
                <PageForRoute route={route} navCollapsed={collapsed} />
              </ErrorBoundary>
            </div>
          </Suspense>
        </div>
      </main>
      <Toaster toasterId={TOASTER_ID} position="bottom-end" offset={{ horizontal: 20, vertical: 84 }} pauseOnHover />
      <ConfirmHost />
      <TransferModal />
      <FilePreviewHost />
      <DropOverlay />
      <WhatsNewHost />
      <EngineUpdateHost />
      <JobsPopup collapsed={collapsed} />
      <CommandPalette />
    </div>
  );
}
