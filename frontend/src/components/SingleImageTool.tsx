// Frame shared by tools that edit one image: preview, before/after comparison, settings,
// save fields and the action bar.

import { useState, type ReactElement, type ReactNode } from "react";
import { makeStyles, mergeClasses } from "@fluentui/react-components";
import { Image24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { UiButton } from "../design/controls";
import { api } from "../lib/bridge";
import { dialogFilter, IMAGE_EXTENSIONS } from "../lib/fileTypes";
import { fileName } from "../lib/format";
import { useIncomingTransfer } from "../lib/useIncomingTransfer";
import { useToolShortcuts } from "../lib/useToolShortcuts";
import type { JobState } from "../stores/jobs";
import { ActionBar } from "./ActionBar";
import { DropZone } from "./DropZone";
import { CompareModes, ImageComparison, type CompareViewMode } from "./ImageComparison";
import { OutputFields } from "./OutputFields";
import { PictureFrame } from "./PictureFrame";
import { RunButton } from "./RunButton";
import type { SaveOutput } from "./SaveOutput";
import { SingleFileHead, Workbench } from "./Workbench";

const useStyles = makeStyles({
  hidden: { display: "none" },
  contents: { display: "contents" },
});

export interface SingleImage {
  width: number;
  height: number;
  dataUrl: string;
}

interface SingleImageToolProps {
  toolId: string;
  /** Loaded image, or null to show the drop zone. */
  image: SingleImage | null;
  sourcePath: string;
  result: { dataUrl: string; resultPath: string } | null;
  onLoad: (path: string) => void;
  onClose: () => void;
  dropTitle: string;
  dropHint: string;
  /** Text after the file name; defaults to the image size. */
  caption?: ReactNode;
  settings: ReactNode;
  /** Replaces the plain preview while editing; stays mounted (hidden) while the result is compared. */
  editor?: ReactNode;
  /** Backdrop for judging transparent parts instead of the checkerboard. */
  stageClassName?: string;
  afterLabel?: string;
  /** Next to the views above the result. */
  resultTools?: ReactNode;
  output: SaveOutput;
  saveExtensions: string[];
  job?: JobState;
  onCancel: () => void;
  /** Main action; `onRun` is falsy while it is not possible. */
  runLabel: string;
  runIcon?: ReactElement;
  onRun: (() => void) | false;
  /** Leaves the result and goes back to the `editor`; without it the action can be run again from the bar. */
  back?: { label: string; onClick: () => void };
  /** Load the result as the new input. */
  onContinue?: () => void;
}

export function SingleImageTool({
  toolId,
  image,
  sourcePath,
  result,
  onLoad,
  onClose,
  dropTitle,
  dropHint,
  caption,
  settings,
  editor,
  stageClassName,
  afterLabel,
  resultTools,
  output,
  saveExtensions,
  job,
  onCancel,
  runLabel,
  runIcon,
  onRun,
  back,
  onContinue,
}: SingleImageToolProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [mode, setMode] = useState<CompareViewMode>("split");
  const ratio = image && image.height > 0 ? image.width / image.height : undefined;

  useIncomingTransfer(toolId, (files) => {
    if (files[0]) onLoad(files[0]);
  });

  const browse = async () => {
    const [path] = await api.dialogs.openFiles([dialogFilter(t, "images")], false);
    if (path) onLoad(path);
  };

  const running = job?.status === "running";
  const canSave = output.canSave && !running;
  useToolShortcuts({ run: result ? canSave && (() => output.saveHere(result.resultPath)) : onRun, open: browse });

  return (
    <Workbench
      toolId={toolId}
      empty={
        !image && (
          <DropZone
            fill
            icon={Image24Regular}
            title={dropTitle}
            hint={dropHint}
            accept={IMAGE_EXTENSIONS}
            onFiles={(paths) => onLoad(paths[0])}
            onBrowse={browse}
          />
        )
      }
      onBrowse={browse}
      browseLabel={t("common.changeImage")}
      onFiles={(paths) => onLoad(paths[0])}
      settings={settings}
    >
      {image && (
        <>
          <SingleFileHead
            path={sourcePath}
            toolId={toolId}
            sendPath={result?.resultPath}
            info={caption ?? `${image.width}×${image.height}`}
            onRemove={onClose}
          >
            {result && back && (
              <UiButton size="sm" variant="subtle" onClick={back.onClick}>
                {back.label}
              </UiButton>
            )}
            {result && onContinue && (
              <UiButton size="sm" variant="subtle" onClick={onContinue}>
                {t("common.continueWithResult")}
              </UiButton>
            )}
          </SingleFileHead>
          {result && (
            <div className="ui-wb-tools">
              <CompareModes mode={mode} onChange={setMode} />
              {resultTools && <div className="ui-wb-tools-end">{resultTools}</div>}
            </div>
          )}
          <div className={mergeClasses("ui-wb-preview", stageClassName && "is-backdrop", stageClassName)}>
            {result && <ImageComparison mode={mode} before={image.dataUrl} after={result.dataUrl} afterLabel={afterLabel} ratio={ratio} />}
            {editor ? (
              <div className={result ? styles.hidden : styles.contents}>{editor}</div>
            ) : (
              !result && <PictureFrame src={image.dataUrl} alt={fileName(sourcePath)} ratio={ratio} />
            )}
          </div>

          <ActionBar
            job={job}
            fields={
              <OutputFields dir={output.pickedDir} onDirChange={output.setDir} name={output.name} onNameChange={output.setName} />
            }
            onCancel={onCancel}
          >
            {result ? (
              <>
                {!back && (
                  <UiButton disabled={!onRun} onClick={() => onRun && onRun()}>
                    {t("jobs.rerun")}
                  </UiButton>
                )}
                <UiButton
                  disabled={running}
                  onClick={() => output.saveAs(result.resultPath, [dialogFilter(t, "images", saveExtensions)])}
                >
                  {t("common.saveAs")}
                </UiButton>
                <RunButton disabled={!canSave} onClick={() => output.saveHere(result.resultPath)}>
                  {t("common.saveBtn")}
                </RunButton>
              </>
            ) : (
              <RunButton icon={runIcon} disabled={!onRun} onClick={() => onRun && onRun()}>
                {runLabel}
              </RunButton>
            )}
          </ActionBar>
        </>
      )}
    </Workbench>
  );
}
