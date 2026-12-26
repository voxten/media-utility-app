import { useTranslation } from "react-i18next";
import { SettingGroup, SettingRow } from "../../../components/SettingRow";
import { UiButton, UiSwitchControl } from "../../../design/controls";
import { playChime, showDesktopNotification } from "../../../stores/jobs";
import { useSettings } from "../../../stores/settings";

export function NotificationsSection() {
  const { t } = useTranslation();
  const settings = useSettings((s) => s.settings)!;
  const update = useSettings((s) => s.update);

  const soundOn = settings.completionSound ?? true;
  const desktopOn = settings.desktopNotifications ?? true;

  const handleTestNotification = () => {
    if (soundOn) playChime("done");
    if (desktopOn) showDesktopNotification(t("app.name"), t("settings.notifications.testSent"), true);
  };

  return (
    <SettingGroup
      title={t("settings.notifications.title")}
      actions={
        <UiButton size="sm" variant="subtle" disabled={!soundOn && !desktopOn} onClick={handleTestNotification}>
          {t("settings.notifications.test")}
        </UiButton>
      }
    >
      <SettingRow title={t("settings.notifications.desktop")}>
        <UiSwitchControl
          checked={desktopOn}
          ariaLabel={t("settings.notifications.desktop")}
          onChange={(desktopNotifications) => update({ desktopNotifications })}
        />
      </SettingRow>
      <SettingRow title={t("settings.notifications.sound")}>
        <UiSwitchControl
          checked={soundOn}
          ariaLabel={t("settings.notifications.sound")}
          onChange={(completionSound) => update({ completionSound })}
        />
      </SettingRow>
    </SettingGroup>
  );
}
