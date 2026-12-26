import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNotify } from "../../../components/notify";
import { PathPicker } from "../../../components/PathPicker";
import { SettingGroup, SettingRow } from "../../../components/SettingRow";
import { UiSelect, UiSwitchControl } from "../../../design/controls";
import { api } from "../../../lib/bridge";
import { dialogFilter } from "../../../lib/fileTypes";
import type { VideoEncoders } from "../../../lib/types";
import { useSettings } from "../../../stores/settings";

const CONCURRENCY_OPTIONS = [1, 2, 4, 6, 8, 12, 16];
const DEVICE_LABELS = { nvenc: "NVENC", qsv: "Quick Sync", amf: "AMF" } as const;
const CODEC_LABELS = { h264: "H.264", hevc: "H.265", av1: "AV1", vp9: "VP9" } as const;

function encoderList(encoders: VideoEncoders): string {
  return encoders.devices
    .map((device) => `${DEVICE_LABELS[device.id]}: ${device.codecs.map((codec) => CODEC_LABELS[codec]).join(", ")}`)
    .join(" · ");
}

export function ProcessingSection() {
  const { t } = useTranslation();
  const notify = useNotify();
  const settings = useSettings((s) => s.settings)!;
  const update = useSettings((s) => s.update);
  const [encoders, setEncoders] = useState<VideoEncoders | null>(null);

  useEffect(() => {
    api.media_convert.encoders().then(setEncoders).catch(() => undefined);
  }, []);

  return (
    <SettingGroup title={t("settings.hardware.processing")}>
      <SettingRow
        title={t("settings.hardware.videoEncoding")}
        description={
          encoders
            ? encoders.devices.length
              ? encoderList(encoders)
              : t("settings.hardware.noVideoEncoder")
            : undefined
        }
      >
        <UiSwitchControl
          checked={settings.videoHardwareEncoding ?? true}
          ariaLabel={t("settings.hardware.videoEncoding")}
          onChange={(videoHardwareEncoding) => update({ videoHardwareEncoding })}
        />
      </SettingRow>
      <SettingRow title={t("settings.hardware.concurrency")} description={t("settings.hardware.concurrencyDesc")}>
        <UiSelect
          options={CONCURRENCY_OPTIONS.map((n) => ({ value: String(n), label: String(n) }))}
          value={String(settings.maxConcurrency ?? 4)}
          ariaLabel={t("settings.hardware.concurrency")}
          onChange={(v) => update({ maxConcurrency: Number(v) })}
        />
      </SettingRow>
      <SettingRow
        title={t("settings.advanced.customFfmpeg")}
        description={t("settings.advanced.customFfmpegDesc")}
        wide
      >
        <PathPicker
          mode="file"
          fileTypes={[dialogFilter(t, "executables")]}
          value={settings.customFfmpegPath || ""}
          placeholder={t("common.notSet")}
          ariaLabel={t("settings.advanced.customFfmpeg")}
          clearable
          onChange={(customFfmpegPath) =>
            update({ customFfmpegPath }).catch(() => notify.error(t("settings.advanced.customFfmpegInvalid")))
          }
        />
      </SettingRow>
    </SettingGroup>
  );
}
