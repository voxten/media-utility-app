// Single source of truth for the 4 tabbed Settings categories.

import type { SettingsTab } from "../stores/ui";

export interface SettingsTabDef {
  id: SettingsTab;
  labelKey: string;
}

export const SETTINGS_TABS: readonly SettingsTabDef[] = [
  { id: "general", labelKey: "settings.tabs.general" },
  { id: "files", labelKey: "settings.tabs.files" },
  { id: "performance", labelKey: "settings.tabs.performance" },
  { id: "dependencies", labelKey: "settings.tabs.dependencies" },
];

export function settingsTabDef(id: SettingsTab): SettingsTabDef {
  return SETTINGS_TABS.find((tab) => tab.id === id) ?? SETTINGS_TABS[0];
}
