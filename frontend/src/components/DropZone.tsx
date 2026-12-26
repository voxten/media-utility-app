import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Body1Strong, Caption1, makeStyles, mergeClasses, shorthands, tokens } from "@fluentui/react-components";
import { ArrowUpload24Regular, type FluentIcon } from "@fluentui/react-icons";
import { UiButton } from "../design/controls";
import { PlusIcon } from "../design/icons";
import { claimDrop, DROP_ZONE_ATTR, matchesExtensions } from "../lib/drop";

const useStyles = makeStyles({
  zone: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    padding: "32px 24px",
    textAlign: "center",
    borderRadius: "14px",
    border: "1px dashed var(--ui-border-strong)",
    backgroundColor: "transparent",
    color: "var(--ui-ink-2)",
    cursor: "pointer",
    transitionProperty: "background-color, border-color",
    transitionDuration: tokens.durationFast,
    outlineStyle: "none",
    ":hover": { ...shorthands.borderColor(tokens.colorBrandStroke1), backgroundColor: "var(--ui-surface)" },
    ":focus-visible": { ...shorthands.borderColor(tokens.colorStrokeFocus2), ...shorthands.borderStyle("solid") },
  },
  compact: { flexDirection: "row", padding: "14px 20px", gap: "12px", textAlign: "left" },
  fill: { flexGrow: 1, minHeight: "320px", padding: "48px 24px" },
  active: {
    ...shorthands.borderColor(tokens.colorBrandStroke1),
    ...shorthands.borderStyle("solid"),
    backgroundColor: "var(--ui-surface-2)",
  },
  iconCompact: { display: "grid", color: "var(--ui-ink-2)", "& svg": { width: "20px", height: "20px" } },
  iconTile: { "& svg": { width: "20px", height: "20px" } },
  hint: { color: tokens.colorNeutralForeground3 },
  texts: { display: "flex", flexDirection: "column", gap: "2px" },
  textsPanel: { alignItems: "center", gap: "4px" },
  title: { fontSize: "14.5px", fontWeight: 600, color: "var(--ui-ink)" },
  panelHint: { maxWidth: "52ch", fontSize: "12.5px", lineHeight: 1.45, color: "var(--ui-ink-2)", textWrap: "balance" },
});

interface DropZoneProps {
  title: ReactNode;
  hint?: ReactNode;
  icon?: FluentIcon;
  /** Allowed extensions, e.g. [".pdf"]. Folders are passed through when allowFolders is set. */
  accept?: string[];
  allowFolders?: boolean;
  compact?: boolean;
  /** Grow to fill the page; for a tool page that shows nothing else until files are added. */
  fill?: boolean;
  onFiles: (paths: string[]) => void;
  onBrowse?: () => void;
  className?: string;
}

export function DropZone({ title, hint, icon: Icon = ArrowUpload24Regular, accept, allowFolders, compact, fill, onFiles, onBrowse, className }: DropZoneProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [over, setOver] = useState(false);

  const accepts = (path: string) => matchesExtensions(path, accept) || (allowFolders && !/\.[^\\/]+$/.test(path));

  return (
    <div
      {...{ [DROP_ZONE_ATTR]: "" }}
      role={compact ? "button" : undefined}
      tabIndex={compact ? 0 : undefined}
      className={mergeClasses(styles.zone, compact && styles.compact, fill && styles.fill, over && styles.active, className)}
      onClick={onBrowse}
      onKeyDown={compact ? (e) => (e.key === "Enter" || e.key === " ") && onBrowse?.() : undefined}
      onDragEnter={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        claimDrop(e, (paths) => {
          const accepted = paths.filter(accepts);
          if (accepted.length) onFiles(accepted);
        });
      }}
    >
      <span className={compact ? styles.iconCompact : mergeClasses("ui-icon-tile", styles.iconTile)}>
        <Icon />
      </span>
      {compact ? (
        <div className={styles.texts}>
          <Body1Strong>{title}</Body1Strong>
          {hint && <Caption1 className={styles.hint}>{hint}</Caption1>}
        </div>
      ) : (
        <>
          <div className={mergeClasses(styles.texts, styles.textsPanel)}>
            <span className={styles.title}>{title}</span>
            {hint && <span className={styles.panelHint}>{hint}</span>}
          </div>
          {onBrowse && (
            <UiButton
              variant="primary"
              onClick={(e) => {
                e.stopPropagation();
                onBrowse();
              }}
            >
              <PlusIcon size={14} />
              {t("common.browse")}
            </UiButton>
          )}
        </>
      )}
    </div>
  );
}
