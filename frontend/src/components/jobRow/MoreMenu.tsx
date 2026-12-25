import type { ReactNode } from "react";
import { Menu, MenuList, MenuPopover, MenuTrigger } from "@fluentui/react-components";
import { MoreHorizontal16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";

/** The "⋯" button with a menu of what is used less often. */
export function MoreMenu({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Menu positioning="below-end">
      <MenuTrigger disableButtonEnhancement>
        <button
          type="button"
          className="ui-btn ui-btn-subtle ui-btn-sm ui-btn-icon app-jobs-icon"
          title={t("common.more")}
          aria-label={t("common.more")}
        >
          <MoreHorizontal16Regular />
        </button>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>{children}</MenuList>
      </MenuPopover>
    </Menu>
  );
}
