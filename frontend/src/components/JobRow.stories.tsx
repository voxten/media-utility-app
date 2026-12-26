import type { Meta, StoryObj } from "@storybook/react-vite";
import { STATES } from "../stories/jobsData";
import { JobRow } from "./JobRow";
import "../stories/appFrame.css";

const meta = {
  title: "Components/JobRow",
  tags: ["!autodocs"],
  parameters: { controls: { disable: true } },
} satisfies Meta;

export default meta;

/** Every state of a job, one under another as in the jobs panel. */
export const States: StoryObj<typeof meta> = {
  render: () => (
    <div className="story-job-rows app-jobs-scroll">
      {STATES.map(({ label, job }) => (
        <section key={label}>
          <h3>{label}</h3>
          <ul>
            <JobRow job={job()} startOpen />
          </ul>
        </section>
      ))}
    </div>
  ),
};
