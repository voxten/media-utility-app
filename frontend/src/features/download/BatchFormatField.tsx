// Quality of links that have not been checked yet and, for a queue, how many run at once and how fast.

import { useTranslation } from "react-i18next";
import { UiSelect } from "../../design/controls";
import { DOWNLOAD_PARALLEL, DOWNLOAD_RATE_LIMITS } from "../../lib/types";
import { useSettings } from "../../stores/settings";
import { useDownloadForm } from "./store";
import { AUDIO_CODECS } from "./types";

const MAX_HEIGHTS = [0, 2160, 1440, 1080, 720, 480];

export function AudioCodecField() {
  const { t } = useTranslation();
  const audioCodec = useDownloadForm((s) => s.audioCodec);
  const set = useDownloadForm((s) => s.set);
  return (
    <UiSelect
      variant="quiet"
      align="left"
      prefix={t("download.toolbarCodec")}
      ariaLabel={t("download.audioCodec")}
      value={audioCodec}
      onChange={(next) => set({ audioCodec: next })}
      options={AUDIO_CODECS.map((c) => ({ value: c, label: c.toUpperCase() }))}
    />
  );
}

export function BatchFormatField({ several }: { several: boolean }) {
  const { t } = useTranslation();
  const batchMode = useDownloadForm((s) => s.batchMode);
  const maxHeight = useDownloadForm((s) => s.maxHeight);
  const set = useDownloadForm((s) => s.set);
  const parallel = useSettings((s) => s.settings?.downloadParallel ?? 1);
  const rateLimit = useSettings((s) => s.settings?.downloadRateLimit ?? 0);
  const updateSettings = useSettings((s) => s.update);

  return (
    <>
      {batchMode === "video" ? (
        <UiSelect
          variant="quiet"
          align="left"
          prefix={t("download.toolbarMax")}
          ariaLabel={t("download.batchFormat.quality")}
          value={String(maxHeight)}
          onChange={(next) => set({ maxHeight: Number(next) })}
          options={MAX_HEIGHTS.map((h) => ({
            value: String(h),
            label: h ? `${h}p` : t("download.batchFormat.best"),
          }))}
        />
      ) : (
        <AudioCodecField />
      )}
      {several && (
        <>
          <UiSelect
            variant="quiet"
            align="left"
            prefix={t("download.toolbarParallel")}
            ariaLabel={t("download.batchFormat.parallel")}
            value={String(parallel)}
            onChange={(next) => {
              const value = DOWNLOAD_PARALLEL.find((n) => String(n) === next);
              if (value) updateSettings({ downloadParallel: value }).catch(() => undefined);
            }}
            options={DOWNLOAD_PARALLEL.map((n) => ({ value: String(n), label: String(n) }))}
          />
          <UiSelect
            variant="quiet"
            align="left"
            prefix={t("download.toolbarLimit")}
            ariaLabel={t("download.batchFormat.rateLimit")}
            value={String(rateLimit)}
            onChange={(next) => {
              const value = DOWNLOAD_RATE_LIMITS.find((mb) => String(mb) === next);
              if (value != null) updateSettings({ downloadRateLimit: value }).catch(() => undefined);
            }}
            options={DOWNLOAD_RATE_LIMITS.map((mb) => ({
              value: String(mb),
              label: mb ? `${mb} MB/s` : t("download.batchFormat.noLimit"),
            }))}
          />
        </>
      )}
    </>
  );
}
