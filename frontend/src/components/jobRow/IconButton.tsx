import type { ReactElement } from "react";
import { UiButton } from "../../design/controls";

interface IconButtonProps {
  label: string;
  icon: ReactElement;
  pressed?: boolean;
  onClick: () => void;
}

export function IconButton({ label, icon, pressed, onClick }: IconButtonProps) {
  return (
    <UiButton
      variant="subtle"
      size="sm"
      iconOnly
      className="app-jobs-icon"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {icon}
    </UiButton>
  );
}
