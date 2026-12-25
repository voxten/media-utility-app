import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useTranslation } from "react-i18next";
import { UiSelect, UiSlider } from "../design/controls";
import { formatList, formatOptions, IMAGE_EXTENSIONS } from "../lib/fileTypes";
import { makeJob } from "../stories/fixtures";
import type { JobState } from "../stores/jobs";
import { ActionBar } from "./ActionBar";
import { DropZone } from "./DropZone";
import { FileList } from "./FileList";
import { OutputFields } from "./OutputFields";
import { RunButton } from "./RunButton";
import { SettingsGroup, SettingsRow } from "./SettingsPanel";
import { Workbench } from "./Workbench";

const FILES = ["C:\\Users\\demo\\Pictures\\IMG_2041.png", "C:\\Users\\demo\\Pictures\\IMG_2042.png"];

/** A file tool: files on the left, settings on the right, saving and starting in the bottom bar. */
function FileTool({ job, initialFiles = FILES }: { job?: JobState; initialFiles?: string[] }) {
  const { t } = useTranslation();
  const [files, setFiles] = useState(initialFiles);
  const [format, setFormat] = useState("WEBP");
  const [quality, setQuality] = useState(80);
  const [dir, setDir] = useState("C:\\Users\\demo\\Pictures\\compressed");

  return (
    <Workbench
      toolId="image_tools"
      empty={
        !files.length && (
          <DropZone
            fill
            title={t("imageTools.dropTitle")}
            hint={t("imageTools.dropHint", { formats: formatList(IMAGE_EXTENSIONS) })}
            accept={IMAGE_EXTENSIONS}
            onFiles={setFiles}
            onBrowse={() => setFiles(FILES)}
          />
        )
      }
      onBrowse={() => undefined}
      onFiles={setFiles}
      settings={
        <SettingsGroup title={t("imageTools.fileSize")}>
          <SettingsRow label={t("common.format")}>
            <UiSelect
              options={formatOptions(["WEBP", "PNG", "JPEG"])}
              value={format}
              ariaLabel={t("common.format")}
              onChange={setFormat}
            />
          </SettingsRow>
          <UiSlider
            label={t("imageTools.quality")}
            value={quality}
            min={1}
            max={100}
            format={(v) => `${v}%`}
            onChange={setQuality}
          />
        </SettingsGroup>
      }
    >
      <FileList files={files} toolId="image_tools" onChange={setFiles} />
      <ActionBar job={job} fields={<OutputFields dir={dir} onDirChange={setDir} />} onCancel={() => undefined}>
        <RunButton disabled={job?.status === "running"} onClick={() => undefined}>
          {t("imageTools.saveAll", { count: files.length })}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}

const meta = {
  title: "Layout/Workbench",
  component: FileTool,
  parameters: { surface: "page" },
} satisfies Meta<typeof FileTool>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = {};

export const Running: Story = { args: { job: makeJob() } };

export const Empty: Story = { args: { initialFiles: [] } };
