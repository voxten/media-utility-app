import type { ReactElement, ReactNode } from "react";
import { UiButton, UiKbd } from "../design/controls";

interface RunButtonProps {
  icon?: ReactElement;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** Main button of a tool in the ActionBar; the same action runs on Ctrl+Enter (`useToolShortcuts`). */
export function RunButton({ icon, disabled, onClick, children }: RunButtonProps) {
  return (
    <UiButton variant="accent" disabled={disabled} onClick={onClick}>
      {icon}
      {children}
      {!disabled && <UiKbd onDark>Ctrl ↵</UiKbd>}
    </UiButton>
  );
}
