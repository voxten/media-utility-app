// Sections and rows of the Settings page.

import type { ReactNode } from "react";

export interface SettingRowProps {
  title: ReactNode;
  /** Only for settings whose name does not explain them. */
  description?: ReactNode;
  children?: ReactNode;
  /** Put the control under the text (for wide inputs). */
  wide?: boolean;
}

export function SettingRow({ title, description, children, wide }: SettingRowProps) {
  return (
    <div className={`settings-row${wide ? " is-wide" : ""}`}>
      <div className="settings-row-text">
        <div className="settings-row-title">{title}</div>
        {description && <div className="settings-row-desc">{description}</div>}
      </div>
      {children && <div className="settings-row-control">{children}</div>}
    </div>
  );
}

export interface SettingGroupProps {
  title: string;
  actions?: ReactNode;
  /** Text that applies to the whole section. */
  note?: ReactNode;
  children: ReactNode;
}

export function SettingGroup({ title, actions, note, children }: SettingGroupProps) {
  return (
    <section>
      <div className="ui-section-head">
        <h2>{title}</h2>
        {actions}
      </div>
      {note && <p className="ui-section-note">{note}</p>}
      <div className="ui-section-card">{children}</div>
    </section>
  );
}
