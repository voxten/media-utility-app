import { useTranslation } from "react-i18next";
import { UiSwitchControl } from "../../design/controls";
import { useSettings } from "../../stores/settings";
import { ClipField } from "./ClipField";
import { useDownloadForm } from "./store";
import { SubtitlesField, type useDownloadSubtitles } from "./SubtitlesField";

interface SwitchRowProps {
  id: string;
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function SwitchRow({ id, label, hint, checked, onChange }: SwitchRowProps) {
  return (
    <div className="ui-inspector-row" title={hint}>
      <label htmlFor={id} className="ui-inspector-label">
        {label}
      </label>
      <div className="ui-inspector-control">
        <UiSwitchControl id={id} checked={checked} ariaLabel={label} onChange={onChange} />
      </div>
    </div>
  );
}

interface DownloadOptionsProps {
  subtitles: ReturnType<typeof useDownloadSubtitles>;
  /** One video rather than a queue or a playlist: only then a part of it can be downloaded. */
  single: boolean;
}

export function DownloadOptions({ subtitles, single }: DownloadOptionsProps) {
  const { t } = useTranslation();
  const sponsorblock = useDownloadForm((s) => s.sponsorblock);
  const probe = useDownloadForm((s) => s.probe);
  const set = useDownloadForm((s) => s.set);
  const embedMeta = useSettings((s) => s.settings?.downloadEmbedMeta ?? true);
  const skipArchived = useSettings((s) => s.settings?.downloadSkipArchived ?? false);
  const updateSettings = useSettings((s) => s.update);

  return (
    <section className="ui-dl-options" aria-label={t("download.optionsTitle")}>
      <h2 className="ui-dl-card-title">{t("download.optionsTitle")}</h2>
      <div className="ui-inspector-list">
        <SubtitlesField subtitles={subtitles} />
        <SwitchRow
          id="dl-opt-meta"
          label={t("download.optMetaShort")}
          hint={t("download.embedMetaHint")}
          checked={embedMeta}
          onChange={(checked) => updateSettings({ downloadEmbedMeta: checked }).catch(() => undefined)}
        />
        <SwitchRow
          id="dl-opt-sponsor"
          label={t("download.optSponsorShort")}
          hint={t("download.sponsorblockHint")}
          checked={sponsorblock}
          onChange={(checked) => set({ sponsorblock: checked })}
        />
        <SwitchRow
          id="dl-opt-archive"
          label={t("download.optArchiveShort")}
          checked={skipArchived}
          onChange={(checked) => updateSettings({ downloadSkipArchived: checked }).catch(() => undefined)}
        />
        {single && <ClipField probe={probe} />}
      </div>
    </section>
  );
}
