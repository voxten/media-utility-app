import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useJobs, type JobState } from "../stores/jobs";
import { makeJob } from "../stories/fixtures";
import { Navigation } from "./Navigation";

const now = () => Date.now() / 1000;

const download = (): JobState =>
  makeJob({
    id: "download",
    kind: "download",
    title: "Big Buck Bunny 60fps 4K",
    percent: 42,
    message: "download.status.downloading",
    extra: { downloaded: 257e6, total: 612e6, speed: 8.2e6 },
  });

const conversion = (): JobState =>
  makeJob({ id: "convert", kind: "media_convert", title: "wakacje.mov", percent: 71, startedAt: now() - 95 });

const starting = (): JobState =>
  makeJob({ id: "starting", kind: "download", title: "Sintel", percent: null, message: "download.status.starting", startedAt: now() });

function NavigationDemo({ jobs, startCollapsed = false }: { jobs: () => JobState[]; startCollapsed?: boolean }) {
  const [collapsed, setCollapsed] = useState(startCollapsed);
  useState(() => {
    const list = jobs();
    useJobs.setState({ jobs: Object.fromEntries(list.map((job) => [job.id, job])), order: list.map((job) => job.id) });
  });
  return <Navigation route="image_tools" collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)} />;
}

const meta = {
  title: "App/Navigation",
  component: NavigationDemo,
  tags: ["!autodocs"],
  parameters: { surface: "page", controls: { disable: true } },
} satisfies Meta<typeof NavigationDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = { args: { jobs: () => [] } };

export const OneJob: Story = { args: { jobs: () => [download()] } };

export const SeveralJobs: Story = { args: { jobs: () => [download(), conversion()] } };

export const Starting: Story = { args: { jobs: () => [starting()] } };

export const Collapsed: Story = { args: { jobs: () => [download()], startCollapsed: true } };
