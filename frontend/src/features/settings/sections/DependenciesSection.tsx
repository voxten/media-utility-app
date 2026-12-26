import { useCallback, useEffect, useState } from "react";
import { Skeleton, SkeletonItem, Spinner } from "@fluentui/react-components";
import {
  ArrowDownload16Regular,
  ArrowSync16Regular,
  Checkmark16Regular,
  Warning16Regular,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { useNotify } from "../../../components/notify";
import { SettingGroup, SettingRow } from "../../../components/SettingRow";
import { UiButton, UiStatus } from "../../../design/controls";
import { api } from "../../../lib/bridge";
import type { Dependency } from "../../../lib/types";
import { useInstallJob } from "../../../lib/useInstallJob";
import { InstallProgress } from "./InstallProgress";
import { useSettingsStyles } from "./styles";

function DependencyRowItem({ dep, onRefresh }: { dep: Dependency; onRefresh: () => void }) {
  const { t } = useTranslation();
  const styles = useSettingsStyles();
  const notify = useNotify();
  const { job, install, cancel } = useInstallJob(dep.id, {
    onInstalled: () => {
      notify.success(t("settings.deps.installed"), { body: t(`settings.deps.${dep.id}`) });
      onRefresh();
    },
    onFailed: (message) => notify.error(t("settings.deps.failed"), { body: message }),
  });

  const tools = dep.usedBy.map((id) => t(`tools.${id}.name`)).join(", ");
  const detailText = dep.detail ? (dep.detail.startsWith("settings.") ? t(dep.detail) : dep.detail) : "";
  const size = !dep.ok && dep.installable && dep.sizeEstimate ? t("settings.deps.downloadSize", { size: dep.sizeEstimate }) : "";

  return (
    <SettingRow
      title={t(`settings.deps.${dep.id}`, { defaultValue: dep.id })}
      description={
        <>
          {[t("settings.usedBy", { tools }), size].filter(Boolean).join(" · ")}
          {detailText && (
            <>
              <br />
              <span className={styles.depDetail}>{detailText}</span>
            </>
          )}
        </>
      }
    >
      {job ? (
        <InstallProgress job={job} onCancel={cancel} />
      ) : dep.ok ? (
        <UiStatus tone="ok" icon={<Checkmark16Regular />}>
          {t("settings.depOk")}
        </UiStatus>
      ) : (
        <div className={styles.depActions}>
          {(dep.required || !dep.installable) && (
            <UiStatus tone={dep.required ? "error" : "warning"} icon={<Warning16Regular />}>
              {dep.required ? t("settings.depMissing") : t("settings.depOptional")}
            </UiStatus>
          )}
          {dep.installable && (
            <UiButton size="sm" variant={dep.required ? "primary" : "secondary"} onClick={install}>
              <ArrowDownload16Regular />
              {t("settings.deps.install")}
            </UiButton>
          )}
        </div>
      )}
    </SettingRow>
  );
}

export function DependenciesSection() {
  const { t } = useTranslation();
  const [deps, setDeps] = useState<Dependency[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const [data] = await Promise.all([
        api.system.dependencies(),
        new Promise((resolve) => setTimeout(resolve, 450)),
      ]);
      setDeps(data);
    } catch {
      setDeps((prev) => prev ?? []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.system.dependencies()
      .then((data) => {
        if (active) setDeps(data);
      })
      .catch(() => {
        if (active) setDeps([]);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <SettingGroup
      title={t("settings.dependencies")}
      actions={
        <UiButton size="sm" variant="subtle" disabled={refreshing} onClick={refresh}>
          {refreshing ? <Spinner size="extra-tiny" /> : <ArrowSync16Regular />}
          {t("settings.refresh")}
        </UiButton>
      }
    >
      {!deps ? (
        <Skeleton>
          <SkeletonItem size={64} />
        </Skeleton>
      ) : (
        deps.map((dep) => <DependencyRowItem key={dep.id} dep={dep} onRefresh={refresh} />)
      )}
    </SettingGroup>
  );
}
