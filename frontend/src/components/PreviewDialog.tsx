// Frame of the previews opened over a page: a name and the content as large as the window allows.

import type { CSSProperties, ReactNode } from "react";
import { Dialog, DialogSurface, makeStyles, mergeClasses } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { UiButton } from "../design/controls";
import { XIcon } from "../design/icons";
import { ON_IMAGE } from "../lib/onImage";

const FIT = "min(92vw, 1000px) - 34px, min(80vh, 1100px) * var(--ratio)";

const useStyles = makeStyles({
  surface: { minWidth: "min(92vw, 360px)", maxWidth: "min(92vw, 1000px)" },
  head: { display: "flex", alignItems: "center", gap: "8px", padding: "10px 10px 10px 16px" },
  name: { fontSize: "14px", fontWeight: 600 },
  info: { flex: "1 0 auto", color: "var(--ui-ink-2)", fontSize: "12.5px" },
  body: { display: "grid", justifyItems: "center", gap: "10px", padding: "0 16px 16px" },
  box: { display: "block", aspectRatio: "var(--ratio)", width: `min(var(--width), ${FIT})`, borderRadius: "4px" },
  page: { width: `min(${FIT})`, outline: "1px solid var(--ui-border)", backgroundColor: ON_IMAGE.paper },
});

interface PreviewDialogProps {
  open: boolean;
  onClose: () => void;
  name: string;
  info?: ReactNode;
  children: ReactNode;
}

export function PreviewDialog({ open, onClose, name, info, children }: PreviewDialogProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface className={mergeClasses("ui-pick-dialog is-fit", styles.surface)} aria-label={name}>
        <div className={styles.head}>
          <span className={mergeClasses("ui-truncate", styles.name)}>{name}</span>
          <span className={styles.info}>{info}</span>
          <UiButton size="sm" variant="subtle" iconOnly title={t("common.close")} aria-label={t("common.close")} onClick={onClose}>
            <XIcon size={15} />
          </UiButton>
        </div>
        <div className={styles.body}>{children}</div>
      </DialogSurface>
    </Dialog>
  );
}

interface PreviewBoxProps {
  width: number;
  height: number;
  /** A PDF page: white paper, shown larger than its size in points. */
  page?: boolean;
}

/** Class and style of content that keeps its shape, fits the dialog and is not blown up. */
export function usePreviewBox({ width, height, page }: PreviewBoxProps) {
  const styles = useStyles();
  return {
    className: mergeClasses(styles.box, page && styles.page),
    style: { "--width": `${width}px`, "--ratio": width / height } as CSSProperties,
  };
}

export function PreviewPicture({ src, ...size }: PreviewBoxProps & { src: string }) {
  const box = usePreviewBox(size);
  return <img src={src} alt="" className={mergeClasses(!size.page && "ui-picture-back", box.className)} style={box.style} />;
}
