import { makeStyles, mergeClasses, Spinner } from "@fluentui/react-components";
import { Copy16Regular, ErrorCircle24Regular, Image24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { AfterGallery } from "../../components/AfterGallery";
import { DropZone } from "../../components/DropZone";
import { EmptyState } from "../../components/EmptyState";
import { FileStrip } from "../../components/FileStrip";
import { ImageCanvasStage } from "../../components/ImageCanvasStage";
import { ImageComparison } from "../../components/ImageComparison";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SingleFileHead, Workbench } from "../../components/Workbench";
import { UiButton } from "../../design/controls";
import { FolderIcon } from "../../design/icons";
import { checkerboard } from "../../lib/checkerboard";
import { ALL_IMAGE_EXTENSIONS, formatList, formatName } from "../../lib/fileTypes";
import { formatBytes } from "../../lib/format";
import { CompressionSettings } from "./CompressionSettings";
import { ImageSettings } from "./ImageSettings";
import { useImageEditor } from "./useImageEditor";

const useStyles = makeStyles({
  stage: { ...checkerboard() },
});

export default function ImageToolsPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const editor = useImageEditor();
  const { files, current, preview, ops, picture, result, draft, seen, format, batchResult, results } = editor;

  const infoLine =
    preview &&
    [
      `${preview.width}×${preview.height}${
        picture && (picture.width !== preview.width || picture.height !== preview.height) ? ` → ${picture.width}×${picture.height}` : ""
      }`,
      formatName(preview.format),
    ].join(" · ");

  const settings = preview && ops && (
    <>
      <CompressionSettings
        value={editor.compression}
        format={format}
        originalBytes={preview.size}
        result={result}
        onChange={editor.changeCompression}
      />
      <ImageSettings
        ops={ops}
        size={preview}
        cropPreset={draft?.preset ?? ops.cropPreset}
        cropping={!!draft}
        onOpsChange={editor.updateOps}
        onCropStart={editor.startCrop}
        onCropPresetChange={editor.changeCropPreset}
      />
    </>
  );

  const stage = editor.error ? (
    <EmptyState icon={ErrorCircle24Regular} title={editor.error} />
  ) : !preview || !ops || !picture || !seen ? (
    <Spinner label={t("common.loading")} />
  ) : draft ? (
    <ImageCanvasStage
      imageSrc={preview.dataUrl}
      naturalWidth={seen.width}
      naturalHeight={seen.height}
      turn={ops}
      cropping
      crop={draft.rect}
      cropPreset={draft.preset}
      onCropChange={editor.changeCrop}
      onApplyCrop={editor.applyCrop}
      onCancelCrop={editor.cancelCrop}
      onResetCrop={editor.resetCrop}
    />
  ) : (
    <ImageComparison
      before={picture.dataUrl}
      after={(!editor.updating && result?.dataUrl) || picture.dataUrl}
      beforeLabel={editor.edited.has(preview.path) ? t("imageTools.edited") : t("imageTools.original")}
      afterLabel={result ? `${formatName(format)} · ${formatBytes(result.outBytes)}` : formatName(format)}
    />
  );

  return (
    <Workbench
      toolId="image_tools"
      actions={
        <UiButton size="sm" variant="subtle" onClick={editor.browseFolder}>
          <FolderIcon size={14} />
          {t("imageTools.pickFolder")}
        </UiButton>
      }
      empty={
        !files.length && (
          <DropZone
            fill
            icon={Image24Regular}
            title={t("imageTools.dropTitle")}
            hint={t("imageTools.dropHint", { formats: formatList(ALL_IMAGE_EXTENSIONS) })}
            accept={ALL_IMAGE_EXTENSIONS}
            onFiles={editor.addFiles}
            onBrowse={editor.browse}
          />
        )
      }
      onBrowse={editor.browse}
      onFiles={editor.addFiles}
      settings={settings}
      logs={editor.job.job?.logs}
    >
      {batchResult && results.open ? (
        <AfterGallery
          title={t("transfer.processedTitle")}
          items={batchResult.results.map((r) => ({
            file: r.dest,
            originalSize: r.inBytes,
            size: r.outBytes,
            savedPercent: r.savedPercent,
            note: r.noGain ? t("imageTools.noGain") : undefined,
          }))}
          onClose={results.close}
        />
      ) : (
        <>
          <SingleFileHead path={current ?? ""} toolId="image_tools" info={infoLine} onRemove={() => editor.removeAt(editor.selected)}>
            {current && editor.edited.has(current) && (
              <UiButton size="sm" variant="subtle" onClick={editor.resetAll}>
                {t("imageTools.reset")}
              </UiButton>
            )}
          </SingleFileHead>
          <div className={draft ? "ui-wb-preview is-flush" : mergeClasses("ui-wb-preview", styles.stage)}>{stage}</div>
          {files.length > 1 && (
            <FileStrip
              files={files}
              selected={editor.selected}
              onSelect={editor.select}
              onRemove={editor.removeAt}
              edited={editor.edited}
              actions={
                <UiButton size="sm" variant="subtle" onClick={editor.applyToAll}>
                  {t("imageTools.applyToAll")}
                </UiButton>
              }
            />
          )}
        </>
      )}

      <ActionBar
        job={editor.job.job}
        fields={<OutputFields dir={editor.outputDir} onDirChange={editor.setOutputDir} />}
        result={editor.barResult}
        onCancel={editor.job.cancel}
      >
        <UiButton disabled={!picture} onClick={editor.copy}>
          <Copy16Regular />
          {t("imageTools.copyClipboard")}
        </UiButton>
        <RunButton disabled={!editor.canSave} onClick={editor.save}>
          {files.length > 1 ? t("imageTools.saveAll", { count: files.length }) : t("imageTools.saveAction")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
