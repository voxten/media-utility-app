import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { confirm } from "../../../components/ConfirmDialog";
import { useNotify } from "../../../components/notify";
import { SettingGroup, SettingRow } from "../../../components/SettingRow";
import { showWhatsNew } from "../../../components/WhatsNewDialog";
import { UiButton } from "../../../design/controls";
import { api, getBackendMode } from "../../../lib/bridge";
import { errorMessage } from "../../../lib/errors";
import type { AppInfo } from "../../../lib/types";
import { useSettings } from "../../../stores/settings";

export function AboutSection() {
  const { t } = useTranslation();
  const notify = useNotify();
  const reset = useSettings((s) => s.reset);
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    api.app.info().then(setInfo).catch(() => undefined);
  }, []);

  const handleReset = async () => {
    const ok = await confirm({
      title: t("settings.advanced.resetConfirmTitle"),
      body: t("settings.advanced.resetConfirmBody"),
      confirmLabel: t("settings.advanced.resetConfirmAction"),
      danger: true,
    });
    if (!ok) return;
    try {
      await reset();
      notify.success(t("settings.advanced.resetSuccess"));
    } catch (err) {
      notify.error(errorMessage(t, err));
    }
  };

  return (
    <SettingGroup title={t("settings.about")}>
      <SettingRow
        title={`${t("app.name")} ${info?.version ?? "…"}`}
        description={
          getBackendMode() === "mock"
            ? t("settings.backendMock")
            : `${t("settings.python", { version: info?.python ?? "…" })} · ${info?.platform ?? ""}`
        }
      >
        <UiButton size="sm" onClick={showWhatsNew}>
          {t("whatsNew.title")}
        </UiButton>
      </SettingRow>
      <SettingRow title={t("settings.advanced.resetSettings")}>
        <UiButton size="sm" onClick={handleReset}>
          {t("settings.advanced.resetBtn")}
        </UiButton>
      </SettingRow>
    </SettingGroup>
  );
}
