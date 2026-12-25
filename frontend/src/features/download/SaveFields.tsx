// Where the file goes and what it will be called, in the bottom bar of the download page.

import { useTranslation } from "react-i18next";
import { FolderField, NameField } from "../../components/OutputFields";
import { exampleFileName, outputExt } from "./formats";
import { DEFAULT_TEMPLATE, useDownloadForm } from "./store";

const TEMPLATE_TOKENS = ["{title}", "{id}", "{ext}"];

export function SaveFields({ single }: { single: boolean }) {
  const { t } = useTranslation();
  const { probe, mode, audioCodec, template, outdir, set } = useDownloadForm();
  const example =
    single && probe
      ? exampleFileName(template, { title: probe.title, id: probe.id ?? "", ext: outputExt(mode, audioCodec) })
      : template;

  return (
    <div className="ui-save-fields">
      <FolderField value={outdir} onChange={(dir) => set({ outdir: dir })} />
      <NameField
        shown={example}
        value={template}
        label={t("download.template")}
        onChange={(next) => set({ template: next })}
        onFinish={() => !template.trim() && set({ template: DEFAULT_TEMPLATE })}
      >
        {TEMPLATE_TOKENS.map((token) => (
          <button key={token} type="button" className="ui-token-btn" onClick={() => set({ template: template + token })}>
            {token}
          </button>
        ))}
      </NameField>
    </div>
  );
}
