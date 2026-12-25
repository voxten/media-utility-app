import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useTranslation } from "react-i18next";
import { UiSegmented, UiSwitchControl } from "../design/controls";
import { PathPicker } from "./PathPicker";
import { SettingGroup, SettingRow } from "./SettingRow";

const meta = {
  title: "Components/SettingRow",
  component: SettingRow,
  args: { title: "" },
} satisfies Meta<typeof SettingRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Group: Story = {
  render: function Render() {
    const { t } = useTranslation();
    const [theme, setTheme] = useState("system");
    const [animations, setAnimations] = useState(true);
    const [dir, setDir] = useState("C:\\Users\\demo\\Downloads");
    return (
      <SettingGroup title={t("settings.appearance")}>
        <SettingRow title={t("settings.theme")}>
          <UiSegmented
            options={["dark", "light", "system"].map((id) => ({ value: id, label: t(`settings.themes.${id}`) }))}
            value={theme}
            ariaLabel={t("settings.theme")}
            onChange={setTheme}
          />
        </SettingRow>
        <SettingRow title={t("settings.animations")} description={t("settings.animationsDescription")}>
          <UiSwitchControl checked={animations} ariaLabel={t("settings.animations")} onChange={setAnimations} />
        </SettingRow>
        <SettingRow title={t("common.outputFolder")} wide>
          <PathPicker value={dir} onChange={setDir} />
        </SettingRow>
      </SettingGroup>
    );
  },
};
