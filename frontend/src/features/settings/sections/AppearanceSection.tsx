import { useEffect } from "react";
import { ColorSwatch, SwatchPicker, Tooltip } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { ACCENT_PRESETS, APP_ACCENT } from "../../../app/theme";
import { SettingGroup, SettingRow } from "../../../components/SettingRow";
import { UiSegmented, UiSelect, UiSwitchControl } from "../../../design/controls";
import { api } from "../../../lib/bridge";
import type { Accent, Backdrop, Language, ThemePreference } from "../../../lib/types";
import { useSettings } from "../../../stores/settings";
import { useUi } from "../../../stores/ui";

const THEMES: ThemePreference[] = ["dark", "light", "system"];
const BACKDROPS: Backdrop[] = ["mica", "micaAlt", "none"];
const LANGUAGES: { id: Language; label: string }[] = [
  { id: "pl", label: "Polski" },
  { id: "en", label: "English" },
];

interface AccentSwatch {
  value: Accent;
  name: string;
  color: string;
}

function AccentPicker() {
  const { t } = useTranslation();
  const accent = useSettings((s) => s.settings?.accent ?? "app");
  const update = useSettings((s) => s.update);
  const systemAccent = useUi((s) => s.systemAccent);

  useEffect(() => {
    useUi.getState().refreshSystemAccent();
  }, []);

  const swatches: AccentSwatch[] = [
    { value: "app", name: "app", color: APP_ACCENT },
    ...(systemAccent ? [{ value: "system" as const, name: "system", color: systemAccent }] : []),
    ...Object.entries(ACCENT_PRESETS).map(([name, color]) => ({ value: color, name, color })),
  ];

  return (
    <SwatchPicker
      aria-label={t("settings.accent")}
      shape="circular"
      size="small"
      selectedValue={accent}
      onSelectionChange={(_, d) => {
        const swatch = swatches.find((s) => s.value === d.selectedValue);
        if (swatch) update({ accent: swatch.value });
      }}
    >
      {swatches.map((swatch) => (
        <Tooltip key={swatch.value} content={t(`settings.accents.${swatch.name}`)} relationship="label">
          <ColorSwatch value={swatch.value} color={swatch.color} />
        </Tooltip>
      ))}
    </SwatchPicker>
  );
}

export function AppearanceSection() {
  const { t } = useTranslation();
  const settings = useSettings((s) => s.settings)!;
  const update = useSettings((s) => s.update);
  const micaSupported = useUi((s) => s.micaSupported);
  const transparent = useUi((s) => s.mica);
  const backdrop = micaSupported ? settings.backdrop : "none";

  const changeBackdrop = (next: Backdrop) => {
    update({ backdrop: next });
    if (next !== "none" && transparent) api.app.setBackdrop(next).catch(() => undefined);
  };

  return (
    <SettingGroup title={t("settings.appearance")}>
      <SettingRow title={t("settings.theme")}>
        <UiSegmented
          options={THEMES.map((theme) => ({ value: theme, label: t(`settings.themes.${theme}`) }))}
          value={settings.theme}
          ariaLabel={t("settings.theme")}
          onChange={(theme) => update({ theme })}
        />
      </SettingRow>
      <SettingRow title={t("settings.accent")}>
        <AccentPicker />
      </SettingRow>
      <SettingRow title={t("settings.language")}>
        <UiSelect
          options={LANGUAGES.map((l) => ({ value: l.id, label: l.label }))}
          value={settings.language}
          ariaLabel={t("settings.language")}
          onChange={(language) => update({ language })}
        />
      </SettingRow>
      <SettingRow
        title={t("settings.backdrop")}
        description={
          !micaSupported
            ? t("settings.micaUnsupported")
            : (backdrop !== "none") !== transparent
              ? t("settings.micaRestart")
              : undefined
        }
      >
        <UiSelect
          options={BACKDROPS.map((kind) => ({ value: kind, label: t(`settings.backdrops.${kind}`) }))}
          value={backdrop}
          disabled={!micaSupported}
          ariaLabel={t("settings.backdrop")}
          onChange={changeBackdrop}
        />
      </SettingRow>
      <SettingRow title={t("settings.animations")} description={t("settings.animationsDescription")}>
        <UiSwitchControl
          checked={settings.animations}
          ariaLabel={t("settings.animations")}
          onChange={(animations) => update({ animations })}
        />
      </SettingRow>
    </SettingGroup>
  );
}
