// Large preview of one PDF page: opens at once with the thumbnail, then swaps in a sharp render.

import { useState } from "react";
import { Dialog, DialogSurface, makeStyles, mergeClasses } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { api } from "../../lib/bridge";
import { ON_IMAGE } from "../../lib/onImage";
import type { PdfPageInfo } from "./usePdfPages";
import { errorMessage } from "../../lib/errors";
import { UiButton } from "../../design/controls";
import { XIcon } from "../../design/icons";
import { useNotify } from "../../components/notify";

const useStyles = makeStyles({
  surface: { minWidth: "min(92vw, 360px)", maxWidth: "min(92vw, 1000px)" },
  head: { display: "flex", alignItems: "center", gap: "8px", padding: "10px 10px 10px 16px" },
  name: { fontSize: "14px", fontWeight: 600 },
  page: { flex: "1 0 auto", color: "var(--ui-ink-2)", fontSize: "12.5px" },
  body: { display: "grid", placeItems: "center", padding: "0 16px 16px" },
  img: { display: "block", height: "min(80vh, 1100px)", maxWidth: "100%", objectFit: "contain", borderRadius: "4px", outline: "1px solid var(--ui-border)", backgroundColor: ON_IMAGE.paper },
});

export function usePdfPagePreview() {
  const styles = useStyles();
  const { t } = useTranslation();
  const notify = useNotify();
  // The last page is kept after closing so the dialog does not empty out during its exit animation.
  const [preview, setPreview] = useState<{ page: PdfPageInfo; src: string } | null>(null);
  const [open, setOpen] = useState(false);

  const show = (page: PdfPageInfo) => {
    setPreview({ page, src: page.thumb });
    setOpen(true);
    api.pdf
      .renderPage(page.file, page.page)
      .then((src) => setPreview((p) => (p && p.page.file === page.file && p.page.page === page.page ? { ...p, src } : p)))
      .catch((err) => notify.error(t("errors.previewFailed"), { body: errorMessage(t, err) }));
  };

  const dialog = (
    <Dialog open={open} onOpenChange={(_, d) => setOpen(d.open)}>
      <DialogSurface className={mergeClasses("ui-pick-dialog is-fit", styles.surface)} aria-label={preview?.page.fileName}>
        {preview && (
          <>
            <div className={styles.head}>
              <span className={mergeClasses("ui-truncate", styles.name)}>{preview.page.fileName}</span>
              <span className={styles.page}>{t("pdf.pageShort", { page: preview.page.page + 1 })}</span>
              <UiButton size="sm" variant="subtle" iconOnly title={t("common.close")} aria-label={t("common.close")} onClick={() => setOpen(false)}>
                <XIcon size={15} />
              </UiButton>
            </div>
            <div className={styles.body}>
              <img className={styles.img} src={preview.src} alt="" />
            </div>
          </>
        )}
      </DialogSurface>
    </Dialog>
  );

  return { show, dialog };
}
