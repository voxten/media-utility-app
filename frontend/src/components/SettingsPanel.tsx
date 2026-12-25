// Rows of a tool's settings, the right-hand side of a Workbench.

import type { ReactNode } from "react";
import { Tooltip } from "@fluentui/react-components";
import { UiSwitchControl } from "../design/controls";
import { InfoIcon } from "../design/icons";

interface SettingsGroupProps {
  title?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}

export function SettingsGroup({ title, actions, children }: SettingsGroupProps) {
  return (
    <section className="ui-set-group">
      {(title || actions) && (
        <div className="ui-set-head">
          {title && <h2>{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

interface SettingsRowProps {
  label: ReactNode;
  /** Explains a setting whose name is not enough. */
  hint?: string;
  /** Puts the control under the label, at full width; for long values. */
  stacked?: boolean;
  children: ReactNode;
}

export function SettingsRow({ label, hint, stacked, children }: SettingsRowProps) {
  return (
    <div className={`ui-inspector-row${stacked ? " is-stacked" : ""}`}>
      <span className="ui-inspector-label">
        {label}
        {hint && <SettingsHint text={hint} />}
      </span>
      <div className="ui-inspector-control">{children}</div>
    </div>
  );
}

export function SettingsHint({ text }: { text: string }) {
  return (
    <Tooltip content={text} relationship="description">
      <span className="ui-set-hint" tabIndex={0}>
        <InfoIcon size={13} />
      </span>
    </Tooltip>
  );
}

interface SettingsSwitchProps {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function SettingsSwitch({ label, hint, checked, disabled, onChange }: SettingsSwitchProps) {
  return (
    <SettingsRow label={label} hint={hint}>
      <UiSwitchControl checked={checked} disabled={disabled} ariaLabel={label} onChange={onChange} />
    </SettingsRow>
  );
}

interface SettingsNumberProps {
  label: string;
  value: number | string;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: string) => void;
}

export function SettingsNumber({ label, value, unit, min, max, step, disabled, onChange }: SettingsNumberProps) {
  return (
    <SettingsRow label={label}>
      <input
        type="number"
        className="ui-input ui-set-number"
        aria-label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      {unit && <span className="ui-muted">{unit}</span>}
    </SettingsRow>
  );
}
