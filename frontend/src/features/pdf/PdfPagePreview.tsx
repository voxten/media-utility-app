// Large preview of one PDF page: opens at once with the thumbnail, then swaps in a sharp render.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNotify } from "../../components/notify";
import { PreviewDialog, PreviewPicture } from "../../components/PreviewDialog";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import type { PdfPageInfo } from "./usePdfPages";

export function usePdfPagePreview() {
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

  const dialog = preview && (
    <PreviewDialog
      open={open}
      onClose={() => setOpen(false)}
      name={preview.page.fileName}
      info={t("pdf.pageShort", { page: preview.page.page + 1 })}
    >
      <PreviewPicture src={preview.src} width={preview.page.width} height={preview.page.height} page />
    </PreviewDialog>
  );

  return { show, dialog };
}
