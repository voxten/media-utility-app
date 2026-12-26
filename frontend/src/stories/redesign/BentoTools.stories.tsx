import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShellPreview } from "./AppShellPreview";
import type { RedesignTheme } from "./primitives";

function themeFromGlobals(globals: Record<string, unknown>): RedesignTheme {
  return globals.theme === "light" ? "light" : "dark";
}

const meta = {
  title: "Redesign/03 Modular Tool Grids",
  tags: ["!autodocs"],
  parameters: { surface: "page" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const ImageCompressor: Story = {
  render: (_args, context) => (
    <AppShellPreview theme={themeFromGlobals(context.globals)} direction="carbon" initialPage="compressor" />
  ),
};

export const VideoConverter: Story = {
  render: (_args, context) => (
    <AppShellPreview theme={themeFromGlobals(context.globals)} direction="atelier" initialPage="media_convert" />
  ),
};

export const VideoDownloader: Story = {
  render: (_args, context) => (
    <AppShellPreview theme={themeFromGlobals(context.globals)} direction="workbench" initialPage="download" />
  ),
};

export const TextToSpeechStudio: Story = {
  render: (_args, context) => (
    <AppShellPreview theme={themeFromGlobals(context.globals)} direction="carbon" initialPage="tts" />
  ),
};
