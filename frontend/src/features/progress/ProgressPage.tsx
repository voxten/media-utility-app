import { useEffect, useRef, useState } from "react";
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { makeStyles, mergeClasses, Popover, PopoverSurface, PopoverTrigger } from "@fluentui/react-components";
import { ArrowCounterclockwise16Regular } from "@fluentui/react-icons";
import { toPng } from "html-to-image";
import { useTranslation } from "react-i18next";
import { create } from "zustand";
import { ActionBar } from "../../components/ActionBar";
import { useNotify } from "../../components/notify";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsRow, SettingsSwitch } from "../../components/SettingsPanel";
import { FileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSegmented, UiSlider } from "../../design/controls";
import { CheckIcon, GripIcon, PlusIcon, XIcon } from "../../design/icons";
import { api } from "../../lib/bridge";
import { checkerboard } from "../../lib/checkerboard";
import { dialogFilter } from "../../lib/fileTypes";
import { fileName, joinPath } from "../../lib/format";
import { useOutputDir } from "../../components/outputDir";
import { ProgressCard, rowPercent, type CardOptions, type ProgressRow, type ValueMode } from "./ProgressCard";
import { errorMessage } from "../../lib/errors";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { useSortableAccessibility } from "../../lib/sortableAccessibility";

// Gradients from the original style.css plus a few extras.
const PRESETS: { name: string; colors: { from: string; to: string } }[] = [
  { name: "purple", colors: { from: "#7d2cff", to: "#d33bff" } },
  { name: "blue", colors: { from: "#3b82f6", to: "#06b6d4" } },
  { name: "cyan", colors: { from: "#00a6ff", to: "#00ffd9" } },
  { name: "red", colors: { from: "#ff6b6b", to: "#ff4d4d" } },
  { name: "green", colors: { from: "#22c55e", to: "#16a34a" } },
  { name: "orange", colors: { from: "#f59e0b", to: "#f97316" } },
  { name: "pink", colors: { from: "#ec4899", to: "#f43f5e" } },
  { name: "gray", colors: { from: "#64748b", to: "#94a3b8" } },
];

let idSeq = 0;
const row = (name: string, value: number, preset: number): ProgressRow => ({ id: `r${++idSeq}`, name, value, total: 100, ...PRESETS[preset].colors });

const MAX_TOTAL = 100_000;

/** Keeps each bar equally full when switching between percentages and counts. */
function convertRows(rows: ProgressRow[], to: ValueMode): ProgressRow[] {
  return rows.map((r) => ({
    ...r,
    value: to === "percent" ? Math.round(rowPercent(r, "count")) : Math.round((r.value / 100) * r.total),
  }));
}
const DEFAULT_ROWS = () => [
  row("Planning", 100, 5),
  row("Writing", 95, 0),
  row("Art", 90, 1),
  row("Posing", 100, 2),
  row("Code", 60, 3),
  row("Audio", 5, 4),
];

interface ProgressState {
  rows: ProgressRow[];
  options: CardOptions;
  bannerPath: string;
  outputDir: string;
  /** "" = the default name. */
  fileName: string;
  set: (patch: Partial<Omit<ProgressState, "set">>) => void;
}

/** `name` with its extension replaced by .png. */
function pngName(name: string): string {
  return `${name.trim().replace(/\.[^./\\]*$/, "")}.png`;
}

const useForm = create<ProgressState>((set) => ({
  rows: DEFAULT_ROWS(),
  options: { title: "", banner: null, width: 900, barHeight: 52, rounded: false, theme: "dark", valueMode: "percent", showValue: true },
  bannerPath: "",
  outputDir: "",
  fileName: "",
  set: (patch) => set(patch),
}));

const useStyles = makeStyles({
  bars: { flex: "0 1 auto", maxHeight: "50%", padding: "8px 14px" },
  preview: checkerboard(),
});

function ColorButton({ row: r, onChange }: { row: ProgressRow; onChange: (c: { from: string; to: string }) => void }) {
  const { t } = useTranslation();
  return (
    <Popover trapFocus>
      <PopoverTrigger disableButtonEnhancement>
        <button
          type="button"
          className="ui-swatch"
          style={{ background: `linear-gradient(135deg, ${r.from}, ${r.to})` }}
          title={t("progress.color")}
          aria-label={t("progress.color")}
        />
      </PopoverTrigger>
      <PopoverSurface>
        <div className="ui-swatch-grid">
          {PRESETS.map(({ name, colors }) => {
            const active = colors.from === r.from && colors.to === r.to;
            return (
              <button
                key={name}
                type="button"
                className="ui-swatch"
                style={{ background: `linear-gradient(135deg, ${colors.from}, ${colors.to})` }}
                onClick={() => onChange(colors)}
                aria-pressed={active}
                aria-label={t(`progress.colors.${name}`)}
                title={t(`progress.colors.${name}`)}
              >
                {active && <CheckIcon size={14} />}
              </button>
            );
          })}
        </div>
        <div className="ui-swatch-custom">
          {t("progress.custom")}
          <input type="color" className="ui-swatch" value={r.from} onChange={(e) => onChange({ from: e.target.value, to: r.to })} aria-label={t("progress.colorFrom")} />
          <input type="color" className="ui-swatch" value={r.to} onChange={(e) => onChange({ from: r.from, to: e.target.value })} aria-label={t("progress.colorTo")} />
        </div>
      </PopoverSurface>
    </Popover>
  );
}

interface CountFieldProps {
  value: number;
  min: number;
  max: number;
  label: string;
  onChange: (value: number) => void;
}

/** Whole number; what is being typed counts only after Enter or leaving the field, the arrow keys at once. */
function CountField({ value, min, max, label, onChange }: CountFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = (next: number) => {
    setDraft(null);
    if (Number.isFinite(next)) onChange(Math.max(min, Math.min(max, Math.round(next))));
  };
  const typed = () => (draft?.trim() ? Number(draft) : value);

  return (
    <input
      className="ui-input ui-set-number"
      inputMode="numeric"
      role="spinbutton"
      value={draft ?? String(value)}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
      onBlur={() => draft !== null && commit(typed())}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit(typed());
        else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          commit(typed() + (e.key === "ArrowUp" ? 1 : -1));
        }
      }}
    />
  );
}

interface SortableRowProps {
  row: ProgressRow;
  mode: ValueMode;
  onChange: (patch: Partial<ProgressRow>) => void;
  onRemove: () => void;
}

function SortableRow({ row: r, mode, onChange, onRemove }: SortableRowProps) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: r.id });
  return (
    <div
      ref={setNodeRef}
      className="ui-bar-row"
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <span className="ui-bar-grip" {...attributes} {...listeners} aria-label={t("progress.reorder")}>
        <GripIcon size={14} />
      </span>
      <ColorButton row={r} onChange={onChange} />
      <input
        className="ui-input"
        value={r.name}
        onChange={(e) => onChange({ name: e.target.value })}
        aria-label={t("progress.name")}
      />
      {mode === "percent" ? (
        <>
          <input
            type="range"
            className="ui-slider"
            min={0}
            max={100}
            value={r.value}
            onChange={(e) => onChange({ value: Number(e.target.value) })}
            aria-label={t("progress.value")}
          />
          <span className="ui-bar-percent">{r.value}%</span>
        </>
      ) : (
        <>
          <CountField
            value={r.value}
            min={0}
            max={r.total}
            label={t("progress.value")}
            onChange={(value) => onChange({ value })}
          />
          <span className="ui-muted">/</span>
          <CountField
            value={r.total}
            min={1}
            max={MAX_TOTAL}
            label={t("progress.total")}
            onChange={(total) => onChange({ total, value: Math.min(r.value, total) })}
          />
        </>
      )}
      <UiButton size="sm" variant="subtle" iconOnly title={t("common.remove")} aria-label={t("common.remove")} onClick={onRemove}>
        <XIcon size={14} />
      </UiButton>
    </div>
  );
}

export default function ProgressPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const notify = useNotify();
  const form = useForm();
  const outputDir = useOutputDir(form.outputDir);
  const cardRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [cardHeight, setCardHeight] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const rowIds = form.rows.map((r) => r.id);
  const accessibility = useSortableAccessibility(rowIds, (id) => form.rows.find((r) => r.id === id)?.name || String(id));

  // The live preview is scaled down to the space it has.
  useEffect(() => {
    const box = previewRef.current;
    if (!box || !cardHeight) return;
    const update = () =>
      setScale(Math.min(1, (box.clientWidth - 40) / form.options.width, (box.clientHeight - 40) / cardHeight));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    return () => observer.disconnect();
  }, [form.options.width, cardHeight]);

  useEffect(() => setSaved(null), [form.rows, form.options]);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const observer = new ResizeObserver(() => setCardHeight(card.offsetHeight));
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  const setOption = <K extends keyof CardOptions>(key: K, value: CardOptions[K]) => form.set({ options: { ...form.options, [key]: value } });
  const updateRow = (id: string, patch: Partial<ProgressRow>) => form.set({ rows: form.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) });

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = form.rows.findIndex((r) => r.id === active.id);
    const to = form.rows.findIndex((r) => r.id === over.id);
    form.set({ rows: arrayMove(form.rows, from, to) });
  };

  const pickBanner = async () => {
    const [path] = await api.dialogs.openFiles([dialogFilter(t, "images", [".png", ".jpg", ".jpeg", ".webp"])], false);
    if (!path) return;
    try {
      form.set({ bannerPath: path, options: { ...form.options, banner: await api.progress.loadBanner(path) } });
    } catch (err) {
      notify.error(t("progress.toast.bannerError"), { body: errorMessage(t, err) });
    }
  };

  const exportPng = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    setSaved(null);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
      const result = await api.progress.save(dataUrl, joinPath(outputDir, pngName(form.fileName || t("progress.defaultName"))));
      setSaved(result.outPath);
    } catch (err) {
      notify.error(t("progress.toast.error"), { body: errorMessage(t, err) });
    } finally {
      setExporting(false);
    }
  };

  const canExport = form.rows.length > 0 && !!outputDir && !exporting;
  useToolShortcuts({ run: canExport && exportPng });

  const setValueMode = (valueMode: ValueMode) => {
    if (valueMode === form.options.valueMode) return;
    form.set({ rows: convertRows(form.rows, valueMode), options: { ...form.options, valueMode } });
  };

  const settings = (
    <>
      <SettingsGroup title={t("progress.header")}>
        <SettingsRow label={t("progress.title")} stacked>
          <input
            className="ui-input"
            value={form.options.title}
            placeholder={t("progress.titlePlaceholder")}
            aria-label={t("progress.title")}
            onChange={(e) => setOption("title", e.target.value)}
          />
        </SettingsRow>
        <SettingsRow label={t("progress.banner")}>
          <UiButton size="sm" title={form.bannerPath || undefined} onClick={pickBanner}>
            <span className="ui-truncate">{form.bannerPath ? fileName(form.bannerPath) : t("common.browse")}</span>
          </UiButton>
          {form.options.banner && (
            <UiButton
              size="sm"
              variant="subtle"
              iconOnly
              title={t("common.remove")}
              aria-label={t("common.remove")}
              onClick={() => form.set({ bannerPath: "", options: { ...form.options, banner: null } })}
            >
              <XIcon size={14} />
            </UiButton>
          )}
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title={t("progress.appearance")}>
        <SettingsRow label={t("progress.background")} stacked>
          <UiSegmented<CardOptions["theme"]>
            options={[
              { value: "dark", label: t("settings.themes.dark") },
              { value: "light", label: t("settings.themes.light") },
            ]}
            value={form.options.theme}
            ariaLabel={t("progress.background")}
            onChange={(theme) => setOption("theme", theme)}
          />
        </SettingsRow>
        <SettingsRow label={t("progress.values")} stacked>
          <UiSegmented<ValueMode>
            options={[
              { value: "percent", label: t("progress.valuesPercent") },
              { value: "count", label: t("progress.valuesCount") },
            ]}
            value={form.options.valueMode}
            ariaLabel={t("progress.values")}
            onChange={setValueMode}
          />
        </SettingsRow>
        <SettingsSwitch
          label={t("progress.showValue")}
          checked={form.options.showValue}
          onChange={(checked) => setOption("showValue", checked)}
        />
        <SettingsSwitch
          label={t("progress.rounded")}
          checked={form.options.rounded}
          onChange={(checked) => setOption("rounded", checked)}
        />
        <UiSlider
          label={t("progress.width")}
          value={form.options.width}
          min={500}
          max={1400}
          step={50}
          format={(v) => `${v} px`}
          onChange={(v) => setOption("width", v)}
        />
        <UiSlider
          label={t("progress.barHeight")}
          value={form.options.barHeight}
          min={32}
          max={80}
          step={4}
          format={(v) => `${v} px`}
          onChange={(v) => setOption("barHeight", v)}
        />
      </SettingsGroup>
    </>
  );

  return (
    <Workbench toolId="progress" settings={settings}>
      <div ref={previewRef} className={mergeClasses("ui-wb-preview", styles.preview)}>
        <div style={{ width: form.options.width * scale, height: cardHeight * scale }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: form.options.width }}>
            <ProgressCard ref={cardRef} rows={form.rows} options={form.options} />
          </div>
        </div>
      </div>
      <FileHead name={t("progress.bars")}>
        <UiButton size="sm" variant="subtle" onClick={() => form.set({ rows: DEFAULT_ROWS() })}>
          <ArrowCounterclockwise16Regular />
          {t("progress.reset")}
        </UiButton>
        <UiButton
          size="sm"
          variant="subtle"
          onClick={() =>
            form.set({ rows: [...form.rows, row(t("progress.newBar"), 50, form.rows.length % PRESETS.length)] })
          }
        >
          <PlusIcon size={13} />
          {t("common.add")}
        </UiButton>
      </FileHead>
      <div className={mergeClasses("ui-wb-scroll", styles.bars)}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={accessibility}
        >
          <SortableContext items={rowIds} strategy={verticalListSortingStrategy}>
            <div>
              {form.rows.map((r) => (
                <SortableRow
                  key={r.id}
                  row={r}
                  mode={form.options.valueMode}
                  onChange={(patch) => updateRow(r.id, patch)}
                  onRemove={() => form.set({ rows: form.rows.filter((x) => x.id !== r.id) })}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
        {form.rows.length === 0 && <p className="ui-set-note">{t("progress.noBars")}</p>}
      </div>

      <ActionBar
        fields={
          <OutputFields
            dir={form.outputDir}
            onDirChange={(dir) => form.set({ outputDir: dir })}
            name={form.fileName}
            defaultName={t("progress.defaultName")}
            onNameChange={(name) => form.set({ fileName: name })}
          />
        }
        result={!!saved && { title: t("progress.toast.saved"), path: saved, sourceToolId: "progress" }}
      >
        <RunButton disabled={!canExport} onClick={exportPng}>
          {exporting ? t("progress.exporting") : t("progress.export")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
