import type { Meta, StoryObj } from "@storybook/react-vite";
import { Video24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { EmptyState } from "./EmptyState";

const meta = {
  title: "Components/EmptyState",
  component: EmptyState,
  args: { title: "" },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: function Render() {
    const { t } = useTranslation();
    return (
      <EmptyState icon={Video24Regular} title={t("instagram.emptyTitle")}>
        {t("instagram.emptyBody")}
      </EmptyState>
    );
  },
};
