import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShellPreview } from "./AppShellPreview";
import {
  BentoToolbarDownloader,
  SpotlightPillDownloader,
  StageInspectorDownloader,
} from "./pages/DownloaderConcepts";
import type { RedesignTheme } from "./primitives";

function themeFromGlobals(globals: Record<string, unknown>): RedesignTheme {
  return globals.theme === "light" ? "light" : "dark";
}

const meta = {
  title: "Redesign/04 Downloader Concepts",
  tags: ["!autodocs"],
  parameters: { surface: "page" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const ASpotlightAndPillBar: Story = {
  name: "A — Spotlight & Pill Bar",
  render: (_args, context) => (
    <AppShellPreview
      theme={themeFromGlobals(context.globals)}
      direction="atelier"
      initialPage="download"
      fullBleed
      customContent={<SpotlightPillDownloader />}
    />
  ),
};

export const BMediaStageAndSideInspector: Story = {
  name: "B — Media Stage + Side Inspector",
  render: (_args, context) => (
    <AppShellPreview
      theme={themeFromGlobals(context.globals)}
      direction="atelier"
      initialPage="download"
      fullBleed
      customContent={<StageInspectorDownloader />}
    />
  ),
};

export const CBentoToolbarAndSplitTiles: Story = {
  name: "C — Bento Toolbar & Split Tiles",
  render: (_args, context) => (
    <AppShellPreview
      theme={themeFromGlobals(context.globals)}
      direction="atelier"
      initialPage="download"
      customContent={<BentoToolbarDownloader />}
    />
  ),
};
