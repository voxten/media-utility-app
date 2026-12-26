// Where the result goes and what it will be called, in the bottom bar of a tool.

import { useState, type ReactNode } from "react";
import { FolderOpen16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { UiButton } from "../design/controls";
import { FileTextIcon, FolderIcon } from "../design/icons";
import { api } from "../lib/bridge";
import { useOpenPath } from "../lib/useOpenPath";
import { useOutputDir } from "./outputDir";

interface FolderFieldProps {
  /** Folder picked in the tool; "" means the default output folder. */
  value: string;
  onChange: (dir: string) => void;
}

export function FolderField({ value, onChange }: FolderFieldProps) {
  const { t } = useTranslation();
  const { openPath } = useOpenPath();
  const dir = useOutputDir(value);

  const pick = async () => {
    const chosen = await api.dialogs.openFolder(dir || undefined);
    if (chosen) onChange(chosen);
  };

  return (
    <div className="ui-save-folder">
      <button
        type="button"
        className="ui-save-field"
        title={dir || undefined}
        aria-label={`${t("common.outputFolder")}: ${dir || t("common.notSet")}`}
        onClick={pick}
      >
        <FolderIcon size={15} />
        <span className="ui-truncate">{dir || t("common.selectFolder")}</span>
      </button>
      {dir && (
        <UiButton
          size="sm"
          variant="subtle"
          iconOnly
          title={t("common.openFolder")}
          aria-label={t("common.openFolder")}
          onClick={() => openPath(dir)}
        >
          <FolderOpen16Regular />
        </UiButton>
      )}
    </div>
  );
}

interface NameFieldProps {
  /** Text shown until the field is clicked. */
  shown: string;
  value: string;
  label: string;
  onChange: (value: string) => void;
  onFinish?: () => void;
  /** Buttons next to the input while it is edited. */
  children?: ReactNode;
}

/** A file name that turns into an input when clicked. */
export function NameField({ shown, value, label, onChange, onFinish, children }: NameFieldProps) {
  const [editing, setEditing] = useState(false);

  const finish = () => {
    onFinish?.();
    setEditing(false);
  };

  if (!editing) {
    return (
      <button type="button" className="ui-save-field" title={label} onClick={() => setEditing(true)}>
        <FileTextIcon size={15} />
        <span className="ui-truncate">{shown}</span>
      </button>
    );
  }

  return (
    <div
      className="ui-save-field is-editing"
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && finish()}
    >
      <input
        value={value}
        placeholder={shown}
        aria-label={label}
        autoFocus
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey || (e.key !== "Enter" && e.key !== "Escape")) return;
          e.preventDefault();
          e.stopPropagation();
          finish();
        }}
      />
      {children}
    </div>
  );
}

interface OutputFieldsProps {
  dir: string;
  onDirChange: (dir: string) => void;
  /** Left out for tools that name the files themselves. */
  name?: string;
  /** Used while `name` is empty. */
  defaultName?: string;
  onNameChange?: (name: string) => void;
}

export function OutputFields({ dir, onDirChange, name = "", defaultName = "", onNameChange }: OutputFieldsProps) {
  const { t } = useTranslation();
  return (
    <div className="ui-save-fields">
      <FolderField value={dir} onChange={onDirChange} />
      {onNameChange && (
        <NameField shown={name.trim() || defaultName} value={name} label={t("common.fileName")} onChange={onNameChange} />
      )}
    </div>
  );
}
