import type { ComponentType, ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { HistoryEntry } from "../../../lib/types";
import type { JobState } from "../../../stores/jobs";
import { AppFrame } from "../../AppFrame";
import { history, sessionJobs, STATES } from "../../jobsData";
import { REPORTED_ACTIONS, useJobPanel, type JobPanelState } from "./jobView";
import { SheetItem, SheetPanel } from "./SheetPanel";
import { SplitItem, SplitPanel } from "./SplitPanel";
import "./jobs.css";

interface JobSet {
  session: () => JobState[];
  history: () => HistoryEntry[];
}

const FULL: JobSet = { session: sessionJobs, history };
const FINISHED: JobSet = { session: () => [], history };
const EMPTY: JobSet = { session: () => [], history: () => [] };

type Panel = ComponentType<{ panel: JobPanelState; onClose: () => void }>;

function ProposalWindow({ jobs, Panel }: { jobs: JobSet; Panel: Panel }) {
  const session = jobs.session();
  const saved = jobs.history();
  const panel = useJobPanel(session, saved);
  return (
    <AppFrame session={session} history={saved}>
      {({ close }) => <Panel panel={panel} onClose={close} />}
    </AppFrame>
  );
}

interface StatesProps {
  layout: "sheet" | "split";
  children: (job: JobState) => ReactNode;
}

function States({ layout, children }: StatesProps) {
  return (
    <div className={`pj-states is-${layout}`}>
      {STATES.map(({ label, job }) => (
        <section key={label} className="pj-state">
          <h2>{label}</h2>
          {children(job())}
        </section>
      ))}
    </div>
  );
}

const meta = {
  title: "Redesign/07 Panel zadań",
  tags: ["!autodocs"],
  parameters: { controls: { disable: true } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const inWindow = (render: Story["render"], name: string): Story => ({ name, render, parameters: { surface: "page" } });

export const SheetFull = inWindow(() => <ProposalWindow jobs={FULL} Panel={SheetPanel} />, "B Szuflada · panel");

export const SheetStates: Story = {
  name: "B Szuflada · elementy",
  render: () => (
    <States layout="sheet">
      {(job) => (
        <ul className="pj-frame">
          <SheetItem job={job} actions={REPORTED_ACTIONS} />
        </ul>
      )}
    </States>
  ),
};

export const SheetHistory = inWindow(() => <ProposalWindow jobs={FINISHED} Panel={SheetPanel} />, "B Szuflada · historia");
export const SheetEmpty = inWindow(() => <ProposalWindow jobs={EMPTY} Panel={SheetPanel} />, "B Szuflada · pusty");

export const SplitFull = inWindow(() => <ProposalWindow jobs={FULL} Panel={SplitPanel} />, "C Lista ze szczegółami · panel");

export const SplitStates: Story = {
  name: "C Lista ze szczegółami · elementy",
  render: () => (
    <States layout="split">
      {(job) => (
        <div className="pj-frame">
          <SplitItem job={job} actions={REPORTED_ACTIONS} />
        </div>
      )}
    </States>
  ),
};

export const SplitHistory = inWindow(
  () => <ProposalWindow jobs={FINISHED} Panel={SplitPanel} />,
  "C Lista ze szczegółami · historia",
);
export const SplitEmpty = inWindow(
  () => <ProposalWindow jobs={EMPTY} Panel={SplitPanel} />,
  "C Lista ze szczegółami · pusty",
);
