import { makeStyles, tokens } from "@fluentui/react-components";

export const useSettingsStyles = makeStyles({
  depDetail: { color: tokens.colorNeutralForeground3, wordBreak: "break-all" },
  depActions: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" },
  depProgress: { display: "flex", flexDirection: "column", gap: "4px", width: "220px", maxWidth: "100%" },
  depProgressHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" },
  progressStatus: { fontSize: "12px", color: "var(--ui-ink-2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  actionRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flexWrap: "wrap",
  },
});
