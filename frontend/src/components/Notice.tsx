import type { ReactNode } from "react";

interface NoticeProps {
  title?: ReactNode;
  children?: ReactNode;
  error?: boolean;
  action?: ReactNode;
}

/** Bar above the work area: what is wrong or missing, and the button that settles it. */
export function Notice({ title, children, error, action }: NoticeProps) {
  return (
    <div className={`ui-notice-bar${error ? " is-error" : ""}`} role={error ? "alert" : "status"}>
      <div className="ui-notice-text">
        {title && <strong>{title}</strong>}
        {children}
      </div>
      {action}
    </div>
  );
}
