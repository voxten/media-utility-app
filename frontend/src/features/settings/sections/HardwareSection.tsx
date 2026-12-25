import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingGroup, SettingRow } from "../../../components/SettingRow";
import { api } from "../../../lib/bridge";
import { formatBytes } from "../../../lib/format";
import type { HardwareInfo } from "../../../lib/types";

export function HardwareSection() {
  const { t } = useTranslation();
  const [hardware, setHardware] = useState<HardwareInfo | null>(null);

  useEffect(() => {
    api.system.hardwareInfo().then(setHardware).catch(() => undefined);
  }, []);

  if (!hardware) return null;

  return (
    <SettingGroup title={t("settings.hardware.title")}>
      <SettingRow title={t("settings.hardware.cpu")}>
        <span className="settings-value">
          {[hardware.cpuName, t("settings.hardware.cpuThreads", { count: hardware.cpuThreads })]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </SettingRow>
      <SettingRow
        title={t("settings.hardware.gpu")}
        description={
          hardware.cudaAvailable
            ? t("settings.hardware.cudaActive", { version: hardware.cudaVersion || "" })
            : t("settings.hardware.cudaInactive")
        }
      >
        <span className="settings-value">
          {hardware.gpus.length ? hardware.gpus.join(", ") : t("settings.hardware.noGpu")}
        </span>
      </SettingRow>
      {!!hardware.ramTotalBytes && (
        <SettingRow title={t("settings.hardware.ram")}>
          <span className="settings-value">
            {t("settings.hardware.ramDetails", {
              avail: formatBytes(hardware.ramAvailBytes ?? 0),
              total: formatBytes(hardware.ramTotalBytes),
            })}
          </span>
        </SettingRow>
      )}
    </SettingGroup>
  );
}
