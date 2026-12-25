import { Caption1, makeStyles, tokens } from "@fluentui/react-components";
import { ArrowDownload16Regular, Copy16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { useNotify } from "../../../components/notify";
import { SettingGroup, SettingRow } from "../../../components/SettingRow";
import { UiButton, UiSelect, UiSwitchControl } from "../../../design/controls";
import { BOOKMARKLET, startBookmarkDrag } from "../../../lib/bookmarklet";
import { errorMessage } from "../../../lib/errors";
import type { GlobalHotkey } from "../../../lib/types";
import { useSettings } from "../../../stores/settings";
import { useUi } from "../../../stores/ui";

const useStyles = makeStyles({
  bookmark: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "5px 12px",
    borderRadius: tokens.borderRadiusCircular,
    border: "1px solid var(--ui-border-strong)",
    backgroundColor: "var(--ui-surface-2)",
    color: "var(--ui-ink)",
    whiteSpace: "nowrap",
    fontSize: tokens.fontSizeBase300,
    cursor: "grab",
    userSelect: "none",
    ":hover": { backgroundColor: "var(--ui-surface-hover)" },
    ":active": { cursor: "grabbing" },
  },
  hotkey: { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "4px" },
  taken: { color: tokens.colorPaletteRedForeground1 },
});

const HOTKEYS: GlobalHotkey[] = ["", "ctrl+alt+d", "ctrl+alt+shift+d", "ctrl+alt+y", "ctrl+alt+shift+y"];

const hotkeyLabel = (combo: string) =>
  combo
    .split("+")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("+");

export function BrowserSection() {
  const { t } = useTranslation();
  const styles = useStyles();
  const notify = useNotify();
  const settings = useSettings((s) => s.settings)!;
  const update = useSettings((s) => s.update);
  const taken = useUi((s) => s.hotkeyTaken);
  const title = t("settings.browser.bookmarkName");

  const copy = () =>
    navigator.clipboard
      ?.writeText(BOOKMARKLET)
      .then(() => notify.success(t("settings.browser.copied")))
      .catch(() => undefined);

  const setHotkey = (globalHotkey: GlobalHotkey) =>
    update({ globalHotkey })
      .then(() => useUi.setState({ hotkeyTaken: "" }))
      .catch((err: unknown) => {
        if (String(err instanceof Error ? err.message : err).includes("errors.hotkeyTaken")) {
          useUi.setState({ hotkeyTaken: globalHotkey });
        } else {
          notify.error(errorMessage(t, err));
        }
      });

  return (
    <SettingGroup title={t("settings.browser.title")}>
      <SettingRow title={t("settings.browser.bookmark")} description={t("settings.browser.bookmarkDesc")}>
        <span className={styles.bookmark} draggable onDragStart={(event) => startBookmarkDrag(event, title)}>
          <ArrowDownload16Regular />
          {title}
        </span>
        <UiButton
          size="sm"
          variant="subtle"
          iconOnly
          title={t("settings.browser.copyHint")}
          aria-label={t("common.copy")}
          onClick={copy}
        >
          <Copy16Regular />
        </UiButton>
      </SettingRow>

      <SettingRow title={t("settings.browser.hotkey")} description={t("settings.browser.hotkeyDesc")}>
        <div className={styles.hotkey}>
          <UiSelect
            options={HOTKEYS.map((value) => ({
              value,
              label: value ? hotkeyLabel(value) : t("settings.browser.hotkeyOff"),
            }))}
            value={settings.globalHotkey ?? ""}
            ariaLabel={t("settings.browser.hotkey")}
            onChange={setHotkey}
          />
          {taken && (
            <Caption1 className={styles.taken}>
              {t("settings.browser.hotkeyTaken", { hotkey: hotkeyLabel(taken) })}
            </Caption1>
          )}
        </div>
      </SettingRow>

      <SettingRow
        title={t("settings.advanced.clipboardWatch")}
        description={t("settings.advanced.clipboardWatchDesc")}
      >
        <UiSwitchControl
          checked={settings.clipboardWatch ?? false}
          ariaLabel={t("settings.advanced.clipboardWatch")}
          onChange={(clipboardWatch) => update({ clipboardWatch })}
        />
      </SettingRow>
    </SettingGroup>
  );
}
