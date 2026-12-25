import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useNotify } from "../../components/notify";
import { SettingsGroup } from "../../components/SettingsPanel";
import { UiButton, UiSegmented } from "../../design/controls";
import { PlusIcon, TrashIcon } from "../../design/icons";
import { api } from "../../lib/bridge";
import { useJobRunner } from "../../lib/useJobRunner";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { GROUP_COLORS, groupColor } from "./groupColors";
import { formatPageRange } from "./pageRange";
import type { PageMark } from "./PdfPageGrid";
import { SinglePdfTool } from "./SinglePdfTool";
import { errorMessage } from "../../lib/errors";
import { useOutputDir } from "../../components/outputDir";
import { FIRST_GROUP, usePdfSplitForm, type SplitGroup, type SplitMode } from "./store";

interface SplitResult {
  files: string[];
  count: number;
  outDir: string;
}

export default function PdfSplitPage() {
  const { t } = useTranslation();
  const notify = useNotify();

  const form = usePdfSplitForm();
  const { file, mode, groups, active, lastPage } = form;
  const outputDir = useOutputDir(form.outputDir);
  const setGroups = (next: SplitGroup[]) => form.set({ groups: next });
  const setActive = (next: number) => form.set({ active: next });
  const setMode = (next: SplitMode) => form.set({ mode: next });

  const split = useJobRunner<SplitResult>("pdf.split", {
    onError: (error) => notify.error(t("pdf.toast.splitError"), { body: error }),
  });

  const changeFile = (next: string | null) => {
    form.set({ file: next, groups: FIRST_GROUP, active: 0, lastPage: null });
    split.reset();
  };

  useIncomingTransfer("pdf_split", (files) => {
    if (files[0]) changeFile(files[0]);
  });

  const marks = useMemo(() => {
    const map = new Map<number, PageMark>();
    if (mode !== "groups") return map;
    groups.forEach((group, i) => {
      for (const page of group.pages) map.set(page, { color: groupColor(group.color), label: `${i + 1}` });
    });
    return map;
  }, [mode, groups]);

  const togglePage = (page: number, extend: boolean) => {
    const anchor = extend && mode === "groups" ? lastPage : null;
    const targets =
      anchor === null
        ? [page]
        : Array.from({ length: Math.abs(page - anchor) + 1 }, (_, i) => Math.min(page, anchor) + i);
    const removing = anchor === null && mode === "groups" && groups[active].pages.includes(page);
    setGroups(
      groups.map((group, i) => {
        const rest = group.pages.filter((p) => !targets.includes(p));
        if (i !== active || removing) return { ...group, pages: rest };
        return { ...group, pages: [...rest, ...targets].sort((a, b) => a - b) };
      }),
    );
    form.set({ mode: "groups", lastPage: page });
  };

  const addGroup = () => {
    const used = new Set(groups.map((g) => g.color));
    const free = GROUP_COLORS.findIndex((_, i) => !used.has(i));
    setGroups([...groups, { color: free >= 0 ? free : groups.length, pages: [] }]);
    setActive(groups.length);
  };

  const removeGroup = () => {
    if (groups.length === 1) {
      setGroups(FIRST_GROUP);
      return;
    }
    setGroups(groups.filter((_, i) => i !== active));
    setActive(Math.max(0, active - 1));
  };

  const outputGroups = groups.map((g) => g.pages).filter((pages) => pages.length);

  const canStart = !!file && !split.running && (mode !== "groups" || outputGroups.length > 0) && !!outputDir;
  const start = () => {
    if (!file) return;
    split.start(() => api.pdf.split(file, outputDir, mode, outputGroups)).catch((err) => notify.error(errorMessage(t, err)));
  };

  const settings = (
    <SettingsGroup title={t("pdf.split.mode")}>
      <UiSegmented<SplitMode>
        options={[
          { value: "all", label: t("pdf.split.modeAll") },
          { value: "groups", label: t("pdf.split.modeGroups") },
        ]}
        value={mode}
        ariaLabel={t("pdf.split.mode")}
        onChange={setMode}
      />
      {mode === "groups" && (
        <>
          <p className="ui-set-note">{t("pdf.split.groupsHint")}</p>
          <div className="ui-set-list">
            {groups.map((group, i) => (
              <button
                key={i}
                type="button"
                className={i === active ? "is-active" : undefined}
                aria-pressed={i === active}
                onClick={() => setActive(i)}
              >
                <span className="ui-dot" style={{ backgroundColor: groupColor(group.color) }} />
                <span>{t("pdf.split.group", { n: i + 1 })}</span>
                <span className="ui-muted">
                  {formatPageRange(new Set(group.pages)) || t("pdf.split.noPages")}
                </span>
              </button>
            ))}
          </div>
          <div className="ui-set-buttons">
            <UiButton size="sm" onClick={addGroup}>
              <PlusIcon size={13} />
              {t("pdf.split.newGroup")}
            </UiButton>
            <UiButton
              size="sm"
              variant="subtle"
              disabled={groups.length === 1 && !groups[0].pages.length}
              onClick={removeGroup}
            >
              <TrashIcon size={14} />
              {t("pdf.split.removeGroup")}
            </UiButton>
          </div>
        </>
      )}
    </SettingsGroup>
  );

  return (
    <SinglePdfTool
      toolId="pdf_split"
      file={file}
      onFileChange={changeFile}
      job={split.job}
      onCancel={split.cancel}
      onRun={canStart && start}
      outputDir={form.outputDir}
      onOutputDirChange={(dir) => form.set({ outputDir: dir })}
      runLabel={t("pdf.split.action")}
      settings={settings}
      pageMarks={{ marks, onToggle: togglePage }}
      result={
        split.result && {
          title: t("pdf.toast.splitSuccess", { count: split.result.count }),
          path: split.result.outDir,
          folder: true,
          files: split.result.files,
          sourceToolId: "pdf_split",
        }
      }
    />
  );
}
