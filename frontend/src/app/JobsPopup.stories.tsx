import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppFrame } from "../stories/AppFrame";
import { downloading, history, sessionJobs } from "../stories/jobsData";
import { JobsPopup } from "./JobsPopup";

const meta = {
  title: "Components/JobsPopup",
  tags: ["!autodocs"],
  parameters: { controls: { disable: true }, surface: "page" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Full: Story = {
  render: () => (
    <AppFrame session={sessionJobs()} history={history()}>
      {({ collapsed }) => <JobsPopup collapsed={collapsed} />}
    </AppFrame>
  ),
};

export const HistoryOnly: Story = {
  render: () => (
    <AppFrame session={[]} history={history()}>
      {({ collapsed }) => <JobsPopup collapsed={collapsed} />}
    </AppFrame>
  ),
};

export const OneJob: Story = {
  render: () => (
    <AppFrame session={[downloading()]} history={[]}>
      {({ collapsed }) => <JobsPopup collapsed={collapsed} />}
    </AppFrame>
  ),
};

export const Empty: Story = {
  render: () => (
    <AppFrame session={[]} history={[]}>
      {({ collapsed }) => <JobsPopup collapsed={collapsed} />}
    </AppFrame>
  ),
};
