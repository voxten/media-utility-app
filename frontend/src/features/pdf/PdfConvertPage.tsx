import { Delete16Regular, Eye16Regular, ImageArrowForward24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { AfterGallery } from "../../components/AfterGallery";
import { DropZone } from "../../components/DropZone";
import { previewFile } from "../../components/FilePreview";
import { FileThumbnail } from "../../components/FileThumbnail";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsRow } from "../../components/SettingsPanel";
import { PictureTile, SortableTiles } from "../../components/SortableTiles";
import { FileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSegmented, UiSelect } from "../../design/controls";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import { addUnique } from "../../lib/fileList";
import { ALL_IMAGE_EXTENSIONS, dialogFilter, formatList, formatOptions } from "../../lib/fileTypes";
import { fileName, joinPath } from "../../lib/format";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useResultView } from "../../lib/useResultView";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { pdfName } from "./pdfName";
import { SinglePdfTool } from "./SinglePdfTool";
import { PDF_IMAGE_FORMATS, usePdfConvertForm } from "./store";

interface ConvertImagesResult {
  files: string[];
  count: number;
  outDir: string;
}

interface ImagesToPdfResult {
  outPath: string;
  pageCount: number;
  bytes: number;
}

export default function PdfConvertPage() {
  const { t } = useTranslation();
  const notify = useNotify();

  const form = usePdfConvertForm();
  const { subTab, pdfFile, format, dpi, pageRange, imageFiles } = form;
  const outputDir = useOutputDir(form.outputDir);
  const setPageRange = (next: string) => form.set({ pageRange: next });
  const setOutputDir = (dir: string) => form.set({ outputDir: dir });

  const toImages = useJobRunner<ConvertImagesResult>("pdf.to_images", {
    onError: (error) => notify.error(t("pdf.toast.toImagesError"), { body: error }),
  });

  const fromImages = useJobRunner<ImagesToPdfResult>("pdf.from_images", {
    onError: (error) => notify.error(t("pdf.toast.fromImagesError"), { body: error }),
  });

  const savedImages = toImages.result?.files ?? [];
  const saved = useResultView(toImages, savedImages.length > 0);

  const changePdf = (next: string | null) => {
    form.set({ pdfFile: next, pageRange: "" });
    toImages.reset();
  };

  const changeImages = (next: string[]) => {
    form.set({ imageFiles: next });
    fromImages.reset();
  };

  const addImages = (files: string[]) => changeImages(addUnique(usePdfConvertForm.getState().imageFiles, files));
  const browseImages = async () => addImages(await api.dialogs.openFiles([dialogFilter(t, "images", ALL_IMAGE_EXTENSIONS)]));

  useIncomingTransfer("pdf_convert", (files, incomingTab) => {
    if (incomingTab === "imagesToPdf" || files.some((f) => /\.(png|jpe?g|webp|bmp|gif|tif|tiff)$/i.test(f))) {
      form.set({ subTab: "imagesToPdf" });
      addImages(files);
    } else if (incomingTab === "pdfToImages" || files.some((f) => /\.pdf$/i.test(f))) {
      form.set({ subTab: "pdfToImages" });
      if (files[0]) changePdf(files[0]);
    }
  });

  const isBusy = toImages.running || fromImages.running;
  const canToImages = !!pdfFile && !isBusy && !!outputDir;
  const canFromImages = imageFiles.length > 0 && !isBusy && !!outputDir;

  const startToImages = () => {
    if (!pdfFile) return;
    toImages.start(() => api.pdf.toImages(pdfFile, outputDir, format, dpi, pageRange)).catch((err) => notify.error(errorMessage(t, err)));
  };

  const startFromImages = () => {
    if (!imageFiles.length) return;
    const target = joinPath(outputDir, pdfName(form.pdfName, t("pdf.convert.defaultPdfName")));
    fromImages.start(() => api.pdf.fromImages(imageFiles, target)).catch((err) => notify.error(errorMessage(t, err)));
  };

  useToolShortcuts(subTab === "imagesToPdf" ? { run: canFromImages && startFromImages, open: browseImages } : {});

  const dpiOptions = [
    { value: 96, label: t("pdf.convert.dpiScreen") },
    { value: 150, label: t("pdf.convert.dpiStandard") },
    { value: 300, label: t("pdf.convert.dpiPrint") },
  ].map((o) => ({ ...o, label: `${o.label} · ${o.value} DPI` }));

  const direction = (
    <UiSegmented<"pdfToImages" | "imagesToPdf">
      options={[
        { value: "pdfToImages", label: t("pdf.convert.pdfToImages") },
        { value: "imagesToPdf", label: t("pdf.convert.imagesToPdf") },
      ]}
      value={subTab}
      ariaLabel={t("pdf.convert.direction")}
      onChange={(next) => form.set({ subTab: next })}
    />
  );

  if (subTab === "pdfToImages") {
    return (
      <SinglePdfTool
        toolId="pdf_convert"
        headerActions={direction}
        file={pdfFile}
        onFileChange={changePdf}
        job={toImages.job}
        onCancel={toImages.cancel}
        runLabel={t("pdf.convert.actionToImages")}
        onRun={canToImages && startToImages}
        outputDir={form.outputDir}
        onOutputDirChange={setOutputDir}
        pageRange={{ value: pageRange, onChange: setPageRange }}
        settings={
          <SettingsGroup title={t("pdf.convert.images")}>
            <SettingsRow label={t("common.format")}>
              <UiSelect
                searchable
                options={formatOptions(PDF_IMAGE_FORMATS)}
                value={format}
                ariaLabel={t("common.format")}
                onChange={(next) => form.set({ format: next })}
              />
            </SettingsRow>
            <SettingsRow label={t("pdf.convert.dpi")} stacked>
              <UiSelect
                options={dpiOptions.map((o) => ({ value: String(o.value), label: o.label }))}
                value={String(dpi)}
                ariaLabel={t("pdf.convert.dpi")}
                onChange={(v) => form.set({ dpi: Number(v) })}
              />
            </SettingsRow>
            <SettingsRow label={t("pdf.convert.pages")} stacked>
              <input
                className="ui-input"
                value={pageRange}
                placeholder={t("pdf.convert.allPages")}
                aria-label={t("pdf.convert.pages")}
                onChange={(e) => setPageRange(e.target.value)}
              />
            </SettingsRow>
          </SettingsGroup>
        }
        gallery={
          saved.open && (
            <AfterGallery title={t("transfer.processedTitle")} items={savedImages.map((file) => ({ file }))} onClose={saved.close} />
          )
        }
        result={
          toImages.result &&
          savedImages.length > 0 && {
            title: t("pdf.toast.toImagesSuccess", { count: toImages.result.count }),
            path: toImages.result.outDir,
            folder: true,
            files: savedImages,
            sourceToolId: "pdf_convert",
          }
        }
      />
    );
  }

  return (
    <Workbench
      toolId="pdf_convert"
      actions={direction}
      empty={
        !imageFiles.length && (
          <DropZone
            fill
            icon={ImageArrowForward24Regular}
            title={t("pdf.dropImagesTitle")}
            hint={t("pdf.dropImagesHint", { formats: formatList(ALL_IMAGE_EXTENSIONS) })}
            accept={ALL_IMAGE_EXTENSIONS}
            onFiles={addImages}
            onBrowse={browseImages}
          />
        )
      }
      onBrowse={browseImages}
      onFiles={addImages}
    >
      <FileHead
        name={t("common.filesTitle", { count: imageFiles.length })}
        send={{ files: imageFiles, toolId: "pdf_convert" }}
        onRemove={() => changeImages([])}
        removeLabel={t("common.clearAll")}
      />
      <div className="ui-wb-scroll">
        <SortableTiles
          items={imageFiles}
          idOf={(file) => file}
          labelOf={fileName}
          onChange={changeImages}
          renderTile={(file, index, overlay) => (
            <PictureTile
              index={index}
              name={fileName(file)}
              title={file}
              overlay={overlay}
              onOpen={() => previewFile(file)}
              picture={<FileThumbnail path={file} />}
              actions={
                <>
                  <UiButton size="sm" iconOnly title={t("common.preview")} aria-label={t("common.preview")} onClick={() => previewFile(file)}>
                    <Eye16Regular />
                  </UiButton>
                  <UiButton
                    size="sm"
                    iconOnly
                    title={t("common.remove")}
                    aria-label={t("common.remove")}
                    onClick={() => changeImages(imageFiles.filter((f) => f !== file))}
                  >
                    <Delete16Regular />
                  </UiButton>
                </>
              }
            />
          )}
        />
      </div>

      <ActionBar
        job={fromImages.job}
        fields={
          <OutputFields
            dir={form.outputDir}
            onDirChange={setOutputDir}
            name={form.pdfName}
            defaultName={t("pdf.convert.defaultPdfName")}
            onNameChange={(next) => form.set({ pdfName: next })}
          />
        }
        result={
          fromImages.result && {
            title: t("pdf.toast.fromImagesSuccess", { count: fromImages.result.pageCount }),
            path: fromImages.result.outPath,
            sourceToolId: "pdf_convert",
          }
        }
        onCancel={fromImages.cancel}
      >
        <RunButton disabled={!canFromImages} onClick={startFromImages}>
          {t("pdf.convert.actionFromImages")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
