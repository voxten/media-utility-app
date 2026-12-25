// The app window at 1280×820 with the real navigation and a tool page behind the jobs panel.

import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigation } from "../app/Navigation";
import { ActionBar } from "../components/ActionBar";
import { FileList } from "../components/FileList";
import { OutputFields } from "../components/OutputFields";
import { RunButton } from "../components/RunButton";
import { SettingsGroup, SettingsRow } from "../components/SettingsPanel";
import { Workbench } from "../components/Workbench";
import { UiSelect, UiSlider } from "../design/controls";
import { ChevronRightIcon } from "../design/icons";
import type { HistoryEntry } from "../lib/types";
import { useJobs, type JobState } from "../stores/jobs";
import { useUi } from "../stores/ui";
import "./appFrame.css";

const FILES = ["C:\\Users\\demo\\Pictures\\IMG_2041.png", "C:\\Users\\demo\\Pictures\\IMG_2042.png"];

const ignore = () => undefined;

function ImagePage() {
  const { t } = useTranslation();
  const [files, setFiles] = useState(FILES);
  const [quality, setQuality] = useState(80);
  return (
    <Workbench
      toolId="image_tools"
      onBrowse={ignore}
      settings={
        <SettingsGroup title={t("imageTools.fileSize")}>
          <SettingsRow label={t("common.format")}>
            <UiSelect
              options={[{ value: "WEBP", label: "WebP" }]}
              value="WEBP"
              ariaLabel={t("common.format")}
              onChange={ignore}
            />
          </SettingsRow>
          <UiSlider
            label={t("imageTools.quality")}
            value={quality}
            min={1}
            max={100}
            format={(value) => `${value}%`}
            onChange={setQuality}
          />
        </SettingsGroup>
      }
    >
      <FileList files={files} toolId="image_tools" onChange={setFiles} />
      <ActionBar
        fields={<OutputFields dir={"C:\\Users\\demo\\Pictures\\webp"} onDirChange={ignore} />}
        onCancel={ignore}
      >
        <RunButton onClick={ignore}>{t("imageTools.saveAll", { count: files.length })}</RunButton>
      </ActionBar>
    </Workbench>
  );
}

interface AppFrameProps {
  session: JobState[];
  history: HistoryEntry[];
  /** The panel, shown while the jobs button in the navigation is on. */
  children: (panel: { collapsed: boolean; close: () => void }) => ReactNode;
}

export function AppFrame({ session, history, children }: AppFrameProps) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const open = useUi((s) => s.jobsPopupOpen);
  const setOpen = useUi((s) => s.setJobsPopupOpen);

  useState(() => {
    useJobs.setState({
      jobs: Object.fromEntries(session.map((job) => [job.id, job])),
      order: session.map((job) => job.id),
      history,
      retried: {},
    });
    useUi.setState({ jobsPopupOpen: true });
  });

  return (
    <div className={`story-window${collapsed ? " is-collapsed" : ""}`}>
      <div className="app-shell">
        <Navigation route="image_tools" collapsed={collapsed} onToggleCollapse={() => setCollapsed((value) => !value)} />
        <main className="app-workspace">
          <header className="app-topbar">
            <nav className="app-breadcrumb">
              <span>{t("app.name")}</span>
              <span className="app-breadcrumb-sep">
                <ChevronRightIcon size={13} />
              </span>
              <span className="app-breadcrumb-current">{t("tools.image_tools.name")}</span>
            </nav>
          </header>
          <div className="app-workspace-body">
            <ImagePage />
          </div>
        </main>
      </div>
      {open && children({ collapsed, close: () => setOpen(false) })}
    </div>
  );
}
