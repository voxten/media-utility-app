import { useTranslation } from "react-i18next";
import { PathPicker } from "../../../components/PathPicker";
import { SettingGroup, SettingRow } from "../../../components/SettingRow";
import { useSettings } from "../../../stores/settings";

export function FilesSection() {
  const { t } = useTranslation();
  const settings = useSettings((s) => s.settings)!;
  const update = useSettings((s) => s.update);

  return (
    <SettingGroup title={t("settings.files")}>
      <SettingRow title={t("settings.outputDir")} description={t("settings.outputDirDescription")} wide>
        <PathPicker
          value={settings.outputDir}
          ariaLabel={t("settings.outputDir")}
          onChange={(outputDir) => update({ outputDir })}
          openable
        />
      </SettingRow>
    </SettingGroup>
  );
}
