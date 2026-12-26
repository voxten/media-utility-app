// Window-wide hint while files are dragged over the app: a drop outside every drop zone
// opens the "Send to" dialog (lib/drop.ts). Hidden over drop zones, which show their own state.

import { useEffect, useState } from "react";
import { ArrowUpload20Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { DROP_ZONE_ATTR } from "../lib/drop";

/** dragover fires every few hundred ms while dragging; no event for this long means the drag left. */
const HIDE_AFTER_MS = 250;

const draggingFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

export function DropOverlay() {
  const { t } = useTranslation();
  const [state, setState] = useState<"none" | "window" | "zone">("none");

  useEffect(() => {
    let timer = 0;
    const hide = () => {
      window.clearTimeout(timer);
      setState("none");
    };
    const onDragOver = (e: DragEvent) => {
      if (!draggingFiles(e)) return;
      const overZone = e.target instanceof Element && e.target.closest(`[${DROP_ZONE_ATTR}]`);
      setState(overZone ? "zone" : "window");
      window.clearTimeout(timer);
      timer = window.setTimeout(hide, HIDE_AFTER_MS);
    };
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", hide);
    window.addEventListener("dragend", hide);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", hide);
      window.removeEventListener("dragend", hide);
    };
  }, []);

  return (
    <div className="app-drop" hidden={state !== "window"} aria-hidden>
      <div className="app-drop-hint">
        <ArrowUpload20Regular />
        {t("transfer.dropHint")}
      </div>
    </div>
  );
}
