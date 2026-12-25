import { useTranslation } from "react-i18next";
import { SETTINGS_TABS, settingsTabDef } from "../../app/settingsTabs";
import { useUi } from "../../stores/ui";
import { AboutSection } from "./sections/AboutSection";
import { AppearanceSection } from "./sections/AppearanceSection";
import { BrowserSection } from "./sections/BrowserSection";
import { CookiesSection } from "./sections/CookiesSection";
import { DependenciesSection } from "./sections/DependenciesSection";
import { EnginesSection } from "./sections/EnginesSection";
import { FilesSection } from "./sections/FilesSection";
import { HardwareSection } from "./sections/HardwareSection";
import { NotificationsSection } from "./sections/NotificationsSection";
import { ProcessingSection } from "./sections/ProcessingSection";
import { StorageSection } from "./sections/StorageSection";
import { WindowSection } from "./sections/WindowSection";

export default function SettingsPage({ navCollapsed = false }: { navCollapsed?: boolean }) {
  const { t } = useTranslation();
  const settingsTab = useUi((s) => s.settingsTab);
  const setSettingsTab = useUi((s) => s.setSettingsTab);
  const tab = settingsTabDef(settingsTab);

  const tabSwitcher = navCollapsed ? (
    <div className="settings-tab-pills" role="tablist" aria-label={t("settings.title")}>
      {SETTINGS_TABS.map((item) => {
        const isActive = item.id === settingsTab;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`settings-tab-pill${isActive ? " is-active" : ""}`}
            onClick={() => setSettingsTab(item.id)}
          >
            {t(item.labelKey)}
          </button>
        );
      })}
    </div>
  ) : undefined;

  return (
    <div className="ui-plain">
      <div className="ui-plain-inner is-narrow">
        {tabSwitcher}
        <h1>{t(tab.labelKey)}</h1>
        {settingsTab === "general" && (
          <>
            <AppearanceSection />
            <NotificationsSection />
            <WindowSection />
            <AboutSection />
          </>
        )}
        {settingsTab === "files" && (
          <>
            <FilesSection />
            <BrowserSection />
            <CookiesSection />
          </>
        )}
        {settingsTab === "performance" && (
          <>
            <ProcessingSection />
            <StorageSection />
            <HardwareSection />
          </>
        )}
        {settingsTab === "dependencies" && (
          <>
            <EnginesSection />
            <DependenciesSection />
          </>
        )}
      </div>
    </div>
  );
}
