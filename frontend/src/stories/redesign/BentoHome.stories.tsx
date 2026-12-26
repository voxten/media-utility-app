import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShellPreview } from "./AppShellPreview";
import { BentoHomePage } from "./pages/BentoHomePage";
import { RedesignRoot, type RedesignDensity, type RedesignTheme } from "./primitives";

function themeFromGlobals(globals: Record<string, unknown>): RedesignTheme {
  return globals.theme === "light" ? "light" : "dark";
}

function StandaloneHome({ theme, density }: { theme: RedesignTheme; density: RedesignDensity }) {
  return (
    <RedesignRoot theme={theme} direction="carbon" density={density}>
      <div className="rd-shell-standalone rd-workspace" style={{ height: "auto", overflow: "visible" }}>
        <BentoHomePage />
      </div>
    </RedesignRoot>
  );
}

const meta = {
  title: "Redesign/02 Bento Home",
  tags: ["!autodocs"],
  parameters: { surface: "page" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Comfortable: Story = {
  render: (_args, context) => <StandaloneHome theme={themeFromGlobals(context.globals)} density="comfortable" />,
};

export const CompactDensity: Story = {
  render: (_args, context) => <StandaloneHome theme={themeFromGlobals(context.globals)} density="compact" />,
};

export const InsideDualRailShell: Story = {
  render: (_args, context) => (
    <AppShellPreview theme={themeFromGlobals(context.globals)} direction="atelier" initialPage="home" />
  ),
};
