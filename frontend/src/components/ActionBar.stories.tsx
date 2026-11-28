import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@fluentui/react-components";
import { ArrowMinimize16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { makeJob } from "../stories/fixtures";
import type { JobState } from "../stores/jobs";
import { ActionBar, type ActionBarResult } from "./ActionBar";

function Bar({ job, result }: { job?: JobState; result?: ActionBarResult }) {
  const { t } = useTranslation();
  return (
    <ActionBar job={job} idleText={t("tts.idle.empty")} result={result} onCancel={() => undefined}>
      <Button appearance="primary" icon={<ArrowMinimize16Regular />} disabled={job?.status === "running"}>
        {t("compressor.compressAction")}
      </Button>
    </ActionBar>
  );
}

const meta = {
  title: "Components/ActionBar",
  component: Bar,
} satisfies Meta<typeof Bar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = {};

export const Running: Story = { args: { job: makeJob() } };

export const Indeterminate: Story = { args: { job: makeJob({ percent: null, message: "download.status.probing" }) } };

export const Done: Story = {
  args: { job: makeJob({ status: "done", percent: 100, message: "compressor.status.done", finishedAt: Date.now() / 1000 }) },
};

export const Failed: Story = {
  args: { job: makeJob({ status: "error", error: "compressor.toast.error", finishedAt: Date.now() / 1000 }) },
};

export const WithResult: Story = {
  args: {
    result: {
      title: "IMG_2041.webp",
      detail: "1.4 MB → 312 KB",
      path: "C:\\Users\\demo\\Pictures\\compressed\\IMG_2041.webp",
      sourceToolId: "compressor",
    },
  },
};

export const WithFolderResult: Story = {
  args: { result: { title: "compressed", path: "C:\\Users\\demo\\Pictures\\compressed", folder: true, sourceToolId: "compressor" } },
};
