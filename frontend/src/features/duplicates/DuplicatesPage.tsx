import { useMemo } from "react";
import {
  Caption1,
  Checkbox,
  makeStyles,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  mergeClasses,
  Text,
  tokens,
} from "@fluentui/react-components";
import {
  ArrowDownload16Regular,
  Delete16Regular,
  FolderOpen16Regular,
  FolderSearch24Regular,
  MoreHorizontal16Regular,
  Open16Regular,
  SelectAllOn16Regular,
  Warning16Regular,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { create } from "zustand";
import { ActionBar } from "../../components/ActionBar";
import { confirm } from "../../components/ConfirmDialog";
import { DropZone } from "../../components/DropZone";
import { EmptyState } from "../../components/EmptyState";
import { useNotify } from "../../components/notify";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsHint } from "../../components/SettingsPanel";
import { FileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSegmented, UiSlider, UiStatus } from "../../design/controls";
import { api } from "../../lib/bridge";
import { useOpenPath } from "../../lib/useOpenPath";
import { dialogFilter } from "../../lib/fileTypes";
import { dirName, fileName, formatBytes, formatDuration } from "../../lib/format";
import { useJobRunner } from "../../lib/useJobRunner";
import { errorMessage } from "../../lib/errors";
import { useToolShortcuts } from "../../lib/useToolShortcuts";

type Mode = "image" | "video";

interface MediaItem {
  path: string;
  filename: string;
  size: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  thumb: string | null;
}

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
  groups: MediaItem[][] | null;
  scanned: number;
  selected: Set<string>;
  set: (patch: Partial<Omit<DuplicatesState, "set">>) => void;
}

const useForm = create<DuplicatesState>((set) => ({
  mode: "image",
  folder: "",
  threshold: 12,
  groups: null,
  scanned: 0,
  selected: new Set(),
  set: (patch) => set(patch),
}));

/** The file to keep in a group: highest resolution, then the largest file. */
function keeper(group: MediaItem[]): MediaItem {
  return [...group].sort((a, b) => (b.width ?? 0) * (b.height ?? 0) - (a.width ?? 0) * (a.height ?? 0) || b.size - a.size)[0];
}

const useStyles = makeStyles({
  group: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    "& + &": { marginTop: "20px" },
  },
  groupHead: { display: "flex", alignItems: "center", gap: "10px" },
  groupTitle: { flexGrow: 1 },
  items: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(176px, 1fr))", gap: "10px" },
  item: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    borderRadius: "10px",
    overflow: "hidden",
    backgroundColor: "var(--ui-surface-2)",
    border: "2px solid var(--ui-border)",
    cursor: "pointer",
    transitionProperty: "border-color",
    transitionDuration: tokens.durationFast,
    ":hover": { border: "2px solid var(--ui-border-strong)" },
  },
  itemSelected: {
    border: "2px solid var(--ui-coral)",
    ":hover": { border: "2px solid var(--ui-coral)" },
  },
  thumb: {
    aspectRatio: "16 / 10",
    width: "100%",
    objectFit: "cover",
    display: "block",
    backgroundColor: "var(--ui-surface-inset)",
  },
  noThumb: { aspectRatio: "16 / 10", display: "grid", placeItems: "center", color: "var(--ui-ink-3)", backgroundColor: "var(--ui-surface-inset)" },
  keep: {
    position: "absolute",
    top: "8px",
    right: "8px",
  },
  info: { display: "flex", flexDirection: "column", gap: "2px", padding: "8px 10px 10px", minWidth: 0 },
  nameRow: { display: "flex", alignItems: "center", gap: "4px" },
  name: { flexGrow: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  muted: { color: "var(--ui-ink-2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
});

function ItemCard({ item, isKeeper, selected, onToggle, onTrash }: { item: MediaItem; isKeeper: boolean; selected: boolean; onToggle: () => void; onTrash: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { openPath, reveal } = useOpenPath();
  const meta = [item.width && item.height ? `${item.width}×${item.height}` : null, formatBytes(item.size), item.duration != null ? formatDuration(item.duration / 1000) : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className={mergeClasses(styles.item, selected && styles.itemSelected)} onClick={onToggle} title={item.path}>
      {item.thumb ? <img className={styles.thumb} src={item.thumb} alt="" draggable={false} /> : <div className={styles.noThumb}>—</div>}
      <Checkbox className="ui-image-check is-danger" checked={selected} onChange={onToggle} onClick={(e) => e.stopPropagation()} aria-label={t("duplicates.select")} />
      {isKeeper && <span className={mergeClasses("ui-image-tag", styles.keep)}>{t("duplicates.best")}</span>}
      <div className={styles.info}>
        <div className={styles.nameRow}>
          <Text weight="semibold" size={200} className={styles.name}>
            {item.filename}
          </Text>
          <Menu>
            <MenuTrigger disableButtonEnhancement>
              <UiButton size="sm" variant="subtle" iconOnly title={t("common.more")} onClick={(e) => e.stopPropagation()} aria-label={t("common.more")}>
                <MoreHorizontal16Regular />
              </UiButton>
            </MenuTrigger>
            <MenuPopover onClick={(e) => e.stopPropagation()}>
              <MenuList>
                <MenuItem icon={<Open16Regular />} onClick={() => openPath(item.path)}>
                  {t("common.open")}
                </MenuItem>
                <MenuItem icon={<FolderOpen16Regular />} onClick={() => reveal(item.path)}>
                  {t("common.showInFolder")}
                </MenuItem>
                <MenuItem icon={<Delete16Regular />} onClick={onTrash}>
                  {t("duplicates.moveToTrash")}
                </MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        </div>
        <Caption1 className={styles.muted}>{meta}</Caption1>
        <Caption1 className={styles.muted}>{dirName(item.path)}</Caption1>
      </div>
    </div>
  );
}

export default function DuplicatesPage() {
  const { t } = useTranslation();
  const { reveal } = useOpenPath();
  const styles = useStyles();
  const notify = useNotify();
  const form = useForm();

  const runner = useJobRunner<ScanResult>("duplicates", {
    onResult: (result) => form.set({ groups: result.groups, scanned: result.scanned, selected: new Set() }),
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
  const fullySelected = useMemo(() => new Set(groups.filter((g) => g.every((i) => form.selected.has(i.path)))), [groups, form.selected]);
  const totals = useMemo(() => {
    const wasted = groups.reduce((n, g) => {
      const keep = keeper(g);
      return n + g.filter((i) => i !== keep).reduce((s, i) => s + i.size, 0);
    }, 0);
    const selectedBytes = groups.flat().filter((i) => form.selected.has(i.path)).reduce((s, i) => s + i.size, 0);
    return { wasted, selectedBytes };
  }, [groups, form.selected]);

  const toggle = (path: string) => {
    const selected = new Set(form.selected);
    if (selected.has(path)) selected.delete(path);
    else selected.add(path);
    form.set({ selected });
  };

  const autoSelect = () => {
    const selected = new Set<string>();
    groups.forEach((g) => {
      const keep = keeper(g);
      g.forEach((i) => i !== keep && selected.add(i.path));
    });
    form.set({ selected });
  };

  // Reads the store, not this render's state: the result can arrive after the page was left and reopened.
  function removeFromResults(paths: Set<string>) {
    const { groups: current, selected } = useForm.getState();
    if (!current) return;
    const next = current.map((g) => g.filter((i) => !paths.has(i.path))).filter((g) => g.length > 1);
    form.set({ groups: next, selected: new Set([...selected].filter((p) => !paths.has(p))) });
  }

  const trash = async (paths: string[]) => {
    if (!paths.length || busy) return;
    const chosen = new Set(paths);
    const emptied = groups.filter((g) => g.every((i) => chosen.has(i.path))).length;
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
      const path = await api.duplicates.exportCsv(groups, out.toLowerCase().endsWith(".csv") ? out : `${out}.csv`);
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

  const settings = (
    <SettingsGroup title={t("duplicates.search")}>
      <fieldset className="ui-fieldset" disabled={busy}>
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
    </SettingsGroup>
  );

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
      settings={settings}
      logs={runner.job?.logs}
    >
      <FileHead
        name={fileName(form.folder) || form.folder}
        title={form.folder}
        info={
          groups.length > 0
            ? [
                t("duplicates.statGroups", { count: groups.length }),
                t("duplicates.statWasted", { size: formatBytes(totals.wasted) }),
              ].join(" · ")
            : undefined
        }
        onRemove={busy ? undefined : () => changeFolder("")}
      >
        {groups.length > 0 && (
          <>
            <UiButton size="sm" variant="subtle" onClick={autoSelect}>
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
        <div className="ui-wb-scroll">
          {groups.map((group, gi) => {
            const keep = keeper(group);
            return (
              <div key={group[0].path} className={styles.group}>
                <div className={styles.groupHead}>
                  <Text weight="semibold" className={styles.groupTitle}>
                    {t("duplicates.groupTitle", { index: gi + 1, count: group.length })}
                  </Text>
                  {fullySelected.has(group) && (
                    <UiStatus tone="error" icon={<Warning16Regular />}>
                      {t("duplicates.allSelected")}
                    </UiStatus>
                  )}
                  <Caption1 className={styles.muted}>{formatBytes(group.reduce((sum, i) => sum + i.size, 0))}</Caption1>
                </div>
                <div className={styles.items}>
                  {group.map((item) => (
                    <ItemCard
                      key={item.path}
                      item={item}
                      isKeeper={item === keep}
                      selected={form.selected.has(item.path)}
                      onToggle={() => toggle(item.path)}
                      onTrash={() => trash([item.path])}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ActionBar
        job={trashRunner.running ? trashRunner.job : runner.job}
        idleText={
          form.selected.size
            ? t("duplicates.idle.selected", { count: form.selected.size, size: formatBytes(totals.selectedBytes) })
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
