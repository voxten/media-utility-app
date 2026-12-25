import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShellPreview } from "./AppShellPreview";
import type { RedesignTheme } from "./primitives";

function themeFromGlobals(globals: Record<string, unknown>): RedesignTheme {
  return globals.theme === "light" ? "light" : "dark";
}

const meta = {
  title: "Redesign/01 Full App Directions",
  tags: ["!autodocs"],
  parameters: { surface: "page" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const DirectionA_DualRail: Story = {
  name: "A · Dual-Rail (Recommended)",
  render: (_args, context) => (
    <AppShellPreview theme={themeFromGlobals(context.globals)} direction="atelier" initialPage="home" />
  ),
};

export const DirectionB_SingleSidebar: Story = {
  name: "B · Single Sidebar (Clean)",
  render: (_args, context) => (
    <AppShellPreview theme={themeFromGlobals(context.globals)} direction="carbon" initialPage="home" />
  ),
};

export const DirectionC_Workbench: Story = {
  name: "C · Workbench (Pinned Flows)",
  render: (_args, context) => (
    <AppShellPreview theme={themeFromGlobals(context.globals)} direction="workbench" initialPage="download" />
  ),
};
