import type { ReactNode } from "react";
import type { FluentIcon } from "@fluentui/react-icons";

export function EmptyState({ icon: Icon, title, children }: { icon?: FluentIcon; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="ui-empty">
      {Icon && (
        <span className="ui-icon-tile">
          <Icon />
        </span>
      )}
      <span className="ui-empty-title">{title}</span>
      {children && <div className="ui-empty-body">{children}</div>}
    </div>
  );
}
