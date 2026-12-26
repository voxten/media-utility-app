// The pages of an open PDF in the work area, each opening in a large preview.

import { ErrorCircle24Regular } from "@fluentui/react-icons";
import { EmptyState } from "../../components/EmptyState";
import { PdfPageGrid, type PdfPageGridProps } from "./PdfPageGrid";
import { usePdfPagePreview } from "./PdfPagePreview";

interface PdfPagesViewProps extends Omit<PdfPageGridProps, "onPreview"> {
  /** Why the file could not be read. */
  error?: string | null;
}

export function PdfPagesView({ error, ...grid }: PdfPagesViewProps) {
  const preview = usePdfPagePreview();
  if (error) {
    return (
      <div className="ui-wb-preview">
        <EmptyState icon={ErrorCircle24Regular} title={error} />
      </div>
    );
  }
  return (
    <div className="ui-wb-scroll">
      <PdfPageGrid {...grid} onPreview={preview.show} />
      {preview.dialog}
    </div>
  );
}
