import { useTranslation } from "react-i18next";
import { PathPicker } from "../../../components/PathPicker";
import { SettingGroup, SettingRow } from "../../../components/SettingRow";
import { UiSelect } from "../../../design/controls";
import { dialogFilter } from "../../../lib/fileTypes";
import { useSettings } from "../../../stores/settings";

const COOKIE_SITES = ["youtube", "x", "instagram", "facebook", "tiktok"] as const;
const BROWSERS = ["", "firefox", "chrome", "edge", "brave", "opera", "vivaldi"] as const;

export function CookiesSection() {
  const { t } = useTranslation();
  const settings = useSettings((s) => s.settings)!;
  const update = useSettings((s) => s.update);

  return (
    <SettingGroup title={t("settings.cookies")} note={t("settings.cookiesDescription")}>
      {COOKIE_SITES.map((site) => (
        <SettingRow key={site} title={t(`settings.cookieSites.${site}`)}>
          <div className="settings-path">
            <PathPicker
              mode="file"
              fileTypes={[dialogFilter(t, "cookies")]}
              value={settings.cookies[site]}
              placeholder={t("common.notSet")}
              ariaLabel={t(`settings.cookieSites.${site}`)}
              clearable
              onChange={(path) => update({ cookies: { ...settings.cookies, [site]: path } })}
            />
          </div>
        </SettingRow>
      ))}
      <SettingRow
        title={t("settings.cookiesFromBrowser")}
        description={t("settings.cookiesFromBrowserDescription")}
      >
        <UiSelect
          options={BROWSERS.map((value) => ({
            value,
            label: value ? t(`settings.browsers.${value}`) : t("settings.browsers.off"),
          }))}
          value={settings.cookiesFromBrowser}
          ariaLabel={t("settings.cookiesFromBrowser")}
          onChange={(cookiesFromBrowser) => update({ cookiesFromBrowser })}
        />
      </SettingRow>
    </SettingGroup>
  );
}
