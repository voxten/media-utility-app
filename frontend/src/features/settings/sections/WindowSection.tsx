import { useTranslation } from "react-i18next";
import { SettingGroup, SettingRow } from "../../../components/SettingRow";
import { UiSwitchControl } from "../../../design/controls";
import { useSettings } from "../../../stores/settings";

export function WindowSection() {
  const { t } = useTranslation();
  const settings = useSettings((s) => s.settings)!;
  const update = useSettings((s) => s.update);

  return (
    <SettingGroup title={t("settings.windowBehavior.title")}>
      <SettingRow title={t("settings.advanced.closeToTray")} description={t("settings.advanced.closeToTrayDesc")}>
        <UiSwitchControl
          checked={settings.closeToTray ?? true}
          ariaLabel={t("settings.advanced.closeToTray")}
          onChange={(closeToTray) => update({ closeToTray })}
        />
      </SettingRow>
      <SettingRow title={t("settings.advanced.confirmExit")}>
        <UiSwitchControl
          checked={settings.confirmExitOnActiveJobs ?? true}
          ariaLabel={t("settings.advanced.confirmExit")}
          onChange={(confirmExitOnActiveJobs) => update({ confirmExitOnActiveJobs })}
        />
      </SettingRow>
    </SettingGroup>
  );
}
