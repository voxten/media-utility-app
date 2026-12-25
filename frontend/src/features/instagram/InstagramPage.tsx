import { useEffect, useMemo, useState } from "react";
import {
  Checkbox,
  makeStyles,
  mergeClasses,
  Spinner,
  tokens,
} from "@fluentui/react-components";
import {
  ArrowDownload16Regular,
  Image24Regular,
  ImageMultiple16Filled,
  ImageMultiple24Regular,
  Stop16Regular,
  Video16Filled,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { AfterGallery, type AfterGalleryItem } from "../../components/AfterGallery";
import { EmptyState } from "../../components/EmptyState";
import { Notice } from "../../components/Notice";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { FileHead, Workbench } from "../../components/Workbench";
import { UiButton } from "../../design/controls";
import { ArrowRightIcon, ClipboardIcon, LinkIcon, SearchIcon, XIcon } from "../../design/icons";
import { api } from "../../lib/bridge";
import { formatBytes, formatDuration } from "../../lib/format";
import type { InstagramItem, InstagramListing, InstagramResult } from "../../lib/types";
import { useJobRunner } from "../../lib/useJobRunner";
import { useInstagramForm } from "./store";
import { errorMessage } from "../../lib/errors";
import { useResultView } from "../../lib/useResultView";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { openLink } from "../../lib/clipboardLink";

// Above this many saved files the result shows the folder instead of a thumbnail per file.
const GALLERY_LIMIT = 40;

const useStyles = makeStyles({
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
    gap: "12px",
  },
  tile: {
    position: "relative",
    aspectRatio: "4 / 5",
    padding: 0,
    borderRadius: "10px",
    border: "2px solid var(--ui-border)",
    backgroundColor: "var(--ui-surface-inset)",
    overflow: "hidden",
    cursor: "pointer",
    display: "grid",
    placeItems: "center",
    color: "var(--ui-ink-2)",
    ":hover": { border: "2px solid var(--ui-border-strong)" },
    ":focus-visible": { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: "2px" },
  },
  tileSelected: {
    border: `2px solid ${tokens.colorBrandStroke1}`,
    ":hover": { border: `2px solid ${tokens.colorBrandStroke1}` },
  },
  tileUnselected: { "& img": { opacity: 0.45 } },
  thumb: { width: "100%", height: "100%", objectFit: "cover" },
  badge: { position: "absolute", right: "8px", bottom: "8px" },
});

export default function InstagramPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const notify = useNotify();
  const form = useInstagramForm();
  const outdir = useOutputDir(form.outdir);
  const { post, selected } = form;

  const probe = useJobRunner<InstagramListing>("instagram.probe", {
    onResult: (result) => form.set({ post: result, selected: result.items.filter((it) => it.selected).map((it) => it.index) }),
    onError: (error) => notify.error(t("instagram.toast.probeError"), { body: error }),
  });

  const download = useJobRunner<InstagramResult>("instagram", {
    onResult: (result) => form.set({ result }),
    onDone: (result) => {
      if (!result.files.length) notify.warning(t("instagram.toast.failed", { count: result.failed }));
    },
    onError: (error) => notify.error(t("instagram.toast.error"), { body: error }),
  });

  const running = probe.running || download.running;
  const activeJob = download.running ? download.job : probe.running ? probe.job : (download.job ?? probe.job);

  const [stoppedJob, setStoppedJob] = useState<string | null>(null);
  const stopListing = () => {
    if (!probe.jobId) return;
    setStoppedJob(probe.jobId);
    api.instagram.stop(probe.jobId).catch((err) => notify.error(errorMessage(t, err)));
  };

  const runProbe = () => {
    const url = form.url.trim();
    if (!url || probe.running) return;
    form.set({ post: null, selected: [], result: null });
    probe.start(() => api.instagram.probe(url)).catch((err) => notify.error(errorMessage(t, err)));
  };

  useEffect(() => {
    if (!useInstagramForm.getState().autoProbe) return; // fresh state: a repeated effect must not probe twice
    form.set({ autoProbe: false });
    runProbe();
  }, [form.autoProbe]); // eslint-disable-line react-hooks/exhaustive-deps -- probes once per auto-probe request, not on every new runProbe

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) form.set({ url: text.trim() });
    } catch {
      /* clipboard not permitted */
    }
  };

  const toggle = (index: number) =>
    form.set({ selected: selected.includes(index) ? selected.filter((i) => i !== index) : [...selected, index] });

  const allSelected = !!post && selected.length === post.items.length;
  // A profile streams its posts page by page while it is being checked.
  const items: InstagramItem[] = post?.items ?? (probe.running ? ((probe.job?.partials ?? []) as InstagramItem[]) : []);
  const fileCount = post ? post.items.reduce((sum, it) => sum + (selected.includes(it.index) ? it.count : 0), 0) : 0;
  const title = post ? post.title || new URL(post.url).hostname.replace(/^www\./, "") : "";

  const startDownload = () => {
    if (!post || selected.length === 0) return;
    download
      .start(() => {
        const keys = post.items.filter((it) => selected.includes(it.index)).map((it) => it.key);
        return api.instagram.start({ url: post.url, outdir, keys, title });
      })
      .catch((err) => notify.error(errorMessage(t, err)));
  };

  const canDownload = !running && !!post && selected.length > 0 && !!outdir;
  useToolShortcuts({ run: canDownload && startDownload });

  const canClear = !running && !!(form.url || post || form.result || probe.job || download.job);
  const clearAll = () => {
    form.set({ url: "", post: null, selected: [], result: null });
    probe.reset();
    download.reset();
    setStoppedJob(null);
  };

  const resultDetail = form.result
    ? [formatBytes(form.result.size), form.result.failed > 0 && t("instagram.toast.failed", { count: form.result.failed })].filter(Boolean).join(" · ")
    : "";

  const tileLabel = (item: InstagramItem) => {
    const key = { image: "instagram.photoN", video: "instagram.videoN", carousel: "instagram.carouselN" }[item.kind];
    return t(key, { n: item.index + 1 });
  };

  const savedItems = useMemo<AfterGalleryItem[]>(() => {
    if (!form.result) return [];
    const thumbnails = new Map(post?.items.map((it) => [it.key, it.thumbnail]));
    const keys = form.result.keys;
    return form.result.files.map((file, i) => ({ file, dataUrl: thumbnails.get(keys[i]) ?? undefined }));
  }, [form.result, post]);

  const saved = useResultView(download, savedItems.length > 0 && savedItems.length <= GALLERY_LIMIT);

  const linkBar = (
    <>
      <div className="ui-dl-hero">
        <div className="ui-dl-url-row">
          <LinkIcon size={16} className="ui-dim" />
          <input
            className="ui-dl-url"
            value={form.url}
            placeholder={t("instagram.urlPlaceholder")}
            aria-label={t("instagram.urlPlaceholder")}
            onChange={(e) => form.set({ url: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && !e.ctrlKey && !e.metaKey && runProbe()}
          />
          {canClear && (
            <UiButton
              size="sm"
              variant="subtle"
              iconOnly
              title={t("common.clear")}
              aria-label={t("common.clear")}
              onClick={clearAll}
            >
              <XIcon size={14} />
            </UiButton>
          )}
          {form.url.trim() ? (
            (!post || form.url.trim() !== post.url) && (
              <UiButton variant={post ? "secondary" : "primary"} disabled={probe.running} onClick={runProbe}>
                {probe.running ? <Spinner size="extra-tiny" /> : <SearchIcon size={14} />}
                {t("download.check")}
              </UiButton>
            )
          ) : (
            <UiButton onClick={paste}>
              <ClipboardIcon size={14} />
              {t("download.paste")}
            </UiButton>
          )}
        </div>
      </div>
      {post?.redirect && (
        <Notice
          title={t("instagram.isVideoTitle")}
          action={
            <UiButton size="sm" variant="primary" onClick={() => openLink({ url: post.url, target: "download" })}>
              {t("instagram.openInVideo")}
              <ArrowRightIcon size={13} />
            </UiButton>
          }
        />
      )}
    </>
  );

  const placeholder = (
    <div className="ui-wb-preview">
      {probe.running ? (
        <Spinner />
      ) : (
        !post?.redirect && (
          <EmptyState icon={ImageMultiple24Regular} title={t("instagram.emptyTitle")}>
            {t("instagram.emptyBody")}
          </EmptyState>
        )
      )}
    </div>
  );

  return (
    <Workbench toolId="instagram" notice={linkBar}>
      {saved.open ? (
        <AfterGallery title={t("instagram.saved")} items={savedItems} onClose={saved.close} />
      ) : post?.redirect || !items.length ? (
        placeholder
      ) : (
        <>
          <FileHead name={post?.kind === "stories" ? t("instagram.storiesOf", { user: title }) : title || t("instagram.loading")}>
            {post && (
              <UiButton
                size="sm"
                variant="subtle"
                onClick={() => form.set({ selected: allSelected ? [] : post.items.map((it) => it.index) })}
              >
                {allSelected ? t("instagram.selectNone") : t("instagram.selectAll")}
              </UiButton>
            )}
          </FileHead>
          <div className="ui-wb-scroll">
            <div className={styles.grid}>
              {items.map((item) => {
                const isSelected = selected.includes(item.index);
                const label = tileLabel(item);
                return (
                  <button
                    key={item.index}
                    type="button"
                    disabled={!post}
                    aria-pressed={isSelected}
                    aria-label={label}
                    title={item.width && item.height ? `${label} · ${item.width}×${item.height}` : label}
                    className={mergeClasses(styles.tile, post ? (isSelected ? styles.tileSelected : styles.tileUnselected) : undefined)}
                    onClick={() => toggle(item.index)}
                  >
                    {item.thumbnail ? (
                      <img src={item.thumbnail} alt="" className={styles.thumb} loading="lazy" draggable={false} />
                    ) : (
                      <Image24Regular />
                    )}
                    {post && <Checkbox className="ui-image-check" checked={isSelected} tabIndex={-1} aria-hidden />}
                    {item.kind === "video" && (
                      <span className={mergeClasses("ui-image-tag", styles.badge)}>
                        <Video16Filled />
                        {item.duration ? formatDuration(item.duration) : null}
                      </span>
                    )}
                    {item.kind === "carousel" && (
                      <span className={mergeClasses("ui-image-tag", styles.badge)}>
                        <ImageMultiple16Filled />
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      <ActionBar
        job={activeJob?.status === "running" || activeJob?.status === "error" ? activeJob : undefined}
        fields={<OutputFields dir={form.outdir} onDirChange={(dir) => form.set({ outdir: dir })} />}
        result={
          !!form.result?.files.length && {
            title: t("instagram.toast.done", { count: form.result.files.length }),
            path: form.result.outdir,
            folder: true,
            files: form.result.files,
            sourceToolId: "instagram",
            detail: resultDetail,
          }
        }
        onCancel={() => (download.running ? download.cancel() : probe.cancel())}
      >
        {probe.running && items.length > 0 && (
          <UiButton title={t("instagram.stopHint")} disabled={stoppedJob === probe.jobId} onClick={stopListing}>
            <Stop16Regular />
            {t("instagram.stop")}
          </UiButton>
        )}
        <RunButton icon={<ArrowDownload16Regular />} disabled={!canDownload} onClick={startDownload}>
          {fileCount > 0 ? t("instagram.downloadCount", { count: fileCount }) : t("download.download")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
