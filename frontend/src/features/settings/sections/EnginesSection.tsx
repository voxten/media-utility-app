import { useEffect } from "react";
import { Skeleton, SkeletonItem, Spinner } from "@fluentui/react-components";
import {
  ArrowClockwise16Regular,
  ArrowDownload16Regular,
  ArrowSync16Regular,
  ArrowUndo16Regular,
  Checkmark16Regular,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { useNotify } from "../../../components/notify";
import { SettingGroup, SettingRow } from "../../../components/SettingRow";
import { UiButton, UiStatus, UiSwitchControl } from "../../../design/controls";
import { api } from "../../../lib/bridge";
import { errorMessage } from "../../../lib/errors";
import type { EngineInfo } from "../../../lib/types";
import { useEngines } from "../../../stores/engines";
import { useJob } from "../../../stores/jobs";
import { useSettings } from "../../../stores/settings";
import { InstallProgress } from "./InstallProgress";
import { useSettingsStyles } from "./styles";

function EngineBadge({ engine }: { engine: EngineInfo }) {
  const { t } = useTranslation();
  if (engine.restartRequired) {
    return <UiStatus>{t("settings.engines.afterRestart")}</UiStatus>;
  }
  if (engine.updateAvailable || !engine.latest) return null;
  return (
    <UiStatus tone="ok" icon={<Checkmark16Regular />}>
      {t("settings.engines.upToDate")}
    </UiStatus>
  );
}

export function EnginesSection() {
  const { t } = useTranslation();
  const styles = useSettingsStyles();
  const notify = useNotify();
  const settings = useSettings((s) => s.settings)!;
  const updateSettings = useSettings((s) => s.update);
  const { engines, jobId, engineId, checking, load, check, update, reset } = useEngines();
  const job = useJob(jobId);
  const running = job?.status === "running";

  useEffect(() => {
    load().catch(() => useEngines.setState({ engines: [] }));
  }, [load, job?.status]);

  const run = (action: () => Promise<void>, error: string) => () => {
    action().catch((err) => notify.error(t(error), { body: errorMessage(t, err) }));
  };

  const list = engines ?? [];
  const installingName = job?.params.name;
  const installingId =
    typeof installingName === "string" ? installingName : (engineId ?? list.find((e) => e.updateAvailable)?.id);
  const needsRestart = list.some((e) => e.restartRequired);
  const canRestore = !running && list.some((e) => e.downloaded);

  return (
    <SettingGroup
      title={t("settings.engines.title")}
      actions={
        <div className={styles.actionRow}>
          {canRestore && (
            <UiButton size="sm" variant="subtle" onClick={run(reset, "engines.failed")}>
              <ArrowUndo16Regular />
              {t("settings.engines.restore")}
            </UiButton>
          )}
          <UiButton size="sm" variant="subtle" disabled={checking || running} onClick={run(check, "settings.engines.checkFailed")}>
            {checking ? <Spinner size="extra-tiny" /> : <ArrowSync16Regular />}
            {t("settings.engines.check")}
          </UiButton>
          {needsRestart && !running && (
            <UiButton size="sm" variant="primary" onClick={run(api.system.restart, "engines.failed")}>
              <ArrowClockwise16Regular />
              {t("engines.restart")}
            </UiButton>
          )}
        </div>
      }
    >
      {!engines ? (
        <Skeleton>
          <SkeletonItem size={64} />
        </Skeleton>
      ) : (
        <>
          {engines.map((engine) => (
            <SettingRow
              key={engine.id}
              title={engine.id}
              description={
                [
                  engine.version ? t("settings.version", { version: engine.version }) : "",
                  engine.updateAvailable ? t("settings.engines.newVersion", { version: engine.latest }) : "",
                ]
                  .filter(Boolean)
                  .join(" · ") || undefined
              }
            >
              {running && engine.id === installingId ? (
                <InstallProgress job={job} onCancel={() => api.jobs.cancel(job.id)} />
              ) : engine.updateAvailable ? (
                !running && (
                  <UiButton size="sm" variant="primary" onClick={run(() => update(engine.id), "engines.failed")}>
                    <ArrowDownload16Regular />
                    {t("engines.update")}
                  </UiButton>
                )
              ) : (
                <EngineBadge engine={engine} />
              )}
            </SettingRow>
          ))}
          <SettingRow title={t("settings.engines.autoCheck")}>
            <UiSwitchControl
              checked={settings.engineUpdateCheck ?? true}
              ariaLabel={t("settings.engines.autoCheck")}
              onChange={(engineUpdateCheck) => updateSettings({ engineUpdateCheck })}
            />
          </SettingRow>
        </>
      )}
    </SettingGroup>
  );
}
