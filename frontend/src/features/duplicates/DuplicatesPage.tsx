import { useMemo } from "react";
import { ArrowDownload16Regular, Delete16Regular, FolderSearch24Regular, SelectAllOn16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { create } from "zustand";
import { ActionBar } from "../../components/ActionBar";
import { confirm } from "../../components/ConfirmDialog";
import { DropZone } from "../../components/DropZone";
import { EmptyState } from "../../components/EmptyState";
import { useNotify } from "../../components/notify";
import { RunButton } from "../../components/RunButton";
import { SettingsHint } from "../../components/SettingsPanel";
import { FileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSegmented, UiSlider } from "../../design/controls";
import { api } from "../../lib/bridge";
import { useOpenPath } from "../../lib/useOpenPath";
import { dialogFilter } from "../../lib/fileTypes";
import { fileName, formatBytes } from "../../lib/format";
import { useJobRunner } from "../../lib/useJobRunner";
import { errorMessage } from "../../lib/errors";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { DuplicateList } from "./DuplicateList";
import { bytesOf, filesOf, nearestLeft, toGroup, withoutFiles, type Group, type MediaItem, type Mode } from "./groups";

interface ScanResult {
  groups: MediaItem[][];
  scanned: number;
  failed: number;
  mode: Mode;
}

interface TrashResult {
  removed: string[];
  failed: number;
  errors: { path: string; error: string }[];
}

interface DuplicatesState {
  mode: Mode;
  folder: string;
  threshold: number;
  groups: Group[] | null;
  scanned: number;
  selected: ReadonlySet<string>;
  /** The file shown large next to the best of its group. */
  focused: string | null;
  set: (patch: Partial<Omit<DuplicatesState, "set">>) => void;
}

const useForm = create<DuplicatesState>((set) => ({
  mode: "image",
  folder: "",
  threshold: 12,
  groups: null,
  scanned: 0,
  selected: new Set(),
  focused: null,
  set: (patch) => set(patch),
}));

const setFocused = (focused: string) => useForm.setState({ focused });

const setSelected = (path: string, on: boolean) =>
  useForm.setState(({ selected }) => {
    const next = new Set(selected);
    if (on) next.add(path);
    else next.delete(path);
    return { selected: next };
  });

export default function DuplicatesPage() {
  const { t } = useTranslation();
  const { reveal } = useOpenPath();
  const notify = useNotify();
  const form = useForm();

  const runner = useJobRunner<ScanResult>("duplicates", {
    onResult: (result) => form.set({ groups: result.groups.map(toGroup), scanned: result.scanned, selected: new Set(), focused: null }),
    onError: (error) => notify.error(t("duplicates.toast.error"), { body: error }),
  });

  const trashRunner = useJobRunner<TrashResult>("duplicates.trash", {
    onResult: (result) => removeFromResults(new Set(result.removed)),
    onDone: (result) => {
      if (result.removed.length) notify.success(t("duplicates.toast.trashed", { count: result.removed.length }));
      if (result.failed) {
        const body = result.errors
          .slice(0, 3)
          .map((e) => `${e.path}: ${errorMessage(t, e.error)}`)
          .join("\n");
        notify.error(t("duplicates.toast.trashError", { count: result.failed }), { body });
      }
    },
    onError: (error) => notify.error(t("duplicates.toast.trashError", { count: 1 }), { body: error }),
  });
  const busy = runner.running || trashRunner.running;

  const groups = useMemo(() => form.groups ?? [], [form.groups]);
  const wasted = useMemo(() => groups.reduce((sum, group) => sum + bytesOf(group.copies), 0), [groups]);
  const selectedBytes = useMemo(() => bytesOf(filesOf(groups).filter((item) => form.selected.has(item.path))), [groups, form.selected]);

  const selectCopies = () => form.set({ selected: new Set(groups.flatMap((group) => group.copies.map((item) => item.path))) });

  // Reads the store, not this render's state: the result can arrive after the page was left and reopened.
  function removeFromResults(paths: Set<string>) {
    const { groups: current, selected, focused } = useForm.getState();
    if (!current) return;
    const left = withoutFiles(current, paths);
    form.set({
      groups: left,
      selected: new Set([...selected].filter((path) => !paths.has(path))),
      focused: focused && nearestLeft(current, focused, left),
    });
  }

  const trash = async (paths: string[]) => {
    if (!paths.length || busy) return;
    const chosen = new Set(paths);
    const emptied = groups.filter((group) => group.files.every((item) => chosen.has(item.path))).length;
    const ok = await confirm({
      title: t("duplicates.confirmTitle", { count: paths.length }),
      body: [emptied > 0 && t("duplicates.confirmAllCopies", { count: emptied }), t("duplicates.confirmBody")].filter(Boolean).join(" "),
      confirmLabel: t("duplicates.moveToTrash"),
      danger: true,
    });
    if (!ok) return;
    trashRunner.start(() => api.duplicates.trash(paths)).catch((err) => notify.error(errorMessage(t, err)));
  };

  const exportCsv = async () => {
    const out = await api.dialogs.saveFile(t("duplicates.csvName"), [dialogFilter(t, "csv")]);
    if (!out) return;
    try {
      const path = await api.duplicates.exportCsv(groups.map((group) => group.files), out.toLowerCase().endsWith(".csv") ? out : `${out}.csv`);
      notify.success(t("duplicates.toast.exported"), { action: { label: t("common.showInFolder"), onClick: () => reveal(path) } });
    } catch (err) {
      notify.error(errorMessage(t, err));
    }
  };

  const canStart = !!form.folder && !busy;
  const start = () =>
    runner.start(() => api.duplicates.scan(form.folder, form.mode, form.threshold)).catch((err) => notify.error(t("duplicates.toast.error"), { body: errorMessage(t, err) }));

  const changeMode = (mode: Mode) => {
    runner.reset();
    form.set({ mode, groups: null, selected: new Set() });
  };

  const changeFolder = (folder: string) => {
    if (folder === useForm.getState().folder) return;
    runner.reset();
    form.set({ folder, groups: null, selected: new Set() });
  };

  const pickFolder = async () => {
    if (busy) return;
    const folder = await api.dialogs.openFolder(form.folder);
    if (folder) changeFolder(folder);
  };

  // A dropped file stands for the folder it is in.
  const dropFolder = async ([path]: string[]) => {
    if (!path || busy) return;
    const info = await api.system.pathInfo(path).catch(() => null);
    changeFolder(info && !info.isDir && info.parent ? info.parent : path);
  };

  useToolShortcuts({ run: canStart && start, open: pickFolder });

  return (
    <Workbench
      toolId="duplicates"
      empty={
        !form.folder && (
          <DropZone
            fill
            allowFolders
            icon={FolderSearch24Regular}
            title={t("duplicates.dropTitle")}
            onFiles={dropFolder}
            onBrowse={pickFolder}
          />
        )
      }
      onBrowse={busy ? undefined : pickFolder}
      browseLabel={t("duplicates.changeFolder")}
      onFiles={dropFolder}
      logs={runner.job?.logs}
    >
      <FileHead
        name={fileName(form.folder) || form.folder}
        title={form.folder}
        info={
          groups.length > 0
            ? [
                t("duplicates.statGroups", { count: groups.length }),
                t("duplicates.statWasted", { size: formatBytes(wasted) }),
              ].join(" · ")
            : undefined
        }
        onRemove={busy ? undefined : () => changeFolder("")}
      >
        {groups.length > 0 && (
          <>
            <UiButton size="sm" variant="subtle" onClick={selectCopies}>
              <SelectAllOn16Regular />
              {t("duplicates.autoSelect")}
            </UiButton>
            <UiButton size="sm" variant="subtle" onClick={exportCsv}>
              <ArrowDownload16Regular />
              CSV
            </UiButton>
          </>
        )}
      </FileHead>
      <fieldset className="ui-wb-tools ui-dup-scan" disabled={busy}>
        <UiSegmented<Mode>
          options={[
            { value: "image", label: t("duplicates.images") },
            { value: "video", label: t("duplicates.videos") },
          ]}
          value={form.mode}
          ariaLabel={t("duplicates.search")}
          onChange={changeMode}
        />
        <UiSlider
          label={
            <>
              {t("duplicates.sensitivity")}
              <SettingsHint text={t("duplicates.sensitivityHint")} />
            </>
          }
          ariaLabel={t("duplicates.sensitivity")}
          value={form.threshold}
          min={2}
          max={24}
          step={2}
          onChange={(threshold) => form.set({ threshold })}
        />
      </fieldset>
      {groups.length === 0 ? (
        <div className="ui-wb-preview">
          {form.groups ? (
            <EmptyState icon={FolderSearch24Regular} title={t("duplicates.noneTitle")}>
              {t("duplicates.noneBody", { count: form.scanned })}
            </EmptyState>
          ) : (
            <EmptyState icon={FolderSearch24Regular} title={t("duplicates.placeholder")} />
          )}
        </div>
      ) : (
        <DuplicateList
          groups={groups}
          mode={form.mode}
          folder={form.folder}
          selected={form.selected}
          focused={form.focused}
          onFocus={setFocused}
          onSelect={setSelected}
          onTrash={trash}
        />
      )}

      <ActionBar
        job={trashRunner.running ? trashRunner.job : runner.job}
        idleText={
          form.selected.size
            ? t("duplicates.idle.selected", { count: form.selected.size, size: formatBytes(selectedBytes) })
            : ""
        }
        onCancel={trashRunner.running ? trashRunner.cancel : runner.cancel}
      >
        {form.selected.size > 0 ? (
          <>
            <UiButton disabled={!canStart} onClick={start}>
              {t("duplicates.scanAgain")}
            </UiButton>
            <UiButton variant="danger" title={t("duplicates.trashHint")} disabled={busy} onClick={() => trash([...form.selected])}>
              <Delete16Regular />
              {t("duplicates.trashSelected", { count: form.selected.size })}
            </UiButton>
          </>
        ) : (
          <RunButton disabled={!canStart} onClick={start}>
            {form.groups ? t("duplicates.scanAgain") : t("duplicates.scan")}
          </RunButton>
        )}
      </ActionBar>
    </Workbench>
  );
}
