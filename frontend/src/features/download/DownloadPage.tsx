import { useEffect, useMemo, useRef, useState, type ClipboardEvent } from "react";
import { Spinner } from "@fluentui/react-components";
import { Add16Regular, ArrowClockwise16Regular, ArrowDownload16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { jobTimeLeft } from "../../app/jobsProgress";
import { ActionBar, type ActionBarResult } from "../../components/ActionBar";
import { confirm } from "../../components/ConfirmDialog";
import { queueOrder, runningItems } from "../../components/jobRow/targets";
import { LogPanel } from "../../components/LogPanel";
import { Notice } from "../../components/Notice";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { ToolPage } from "../../components/Page";
import { RunButton } from "../../components/RunButton";
import { UiButton, UiSegmented } from "../../design/controls";
import {
  ArrowRightIcon,
  ClipboardIcon,
  JobsListIcon,
  LinkIcon,
  PlayIcon,
  PlusIcon,
  SearchIcon,
  VideoIcon,
  XIcon,
} from "../../design/icons";
import { api } from "../../lib/bridge";
import { appendToQueue, openLink } from "../../lib/clipboardLink";
import { errorMessage } from "../../lib/errors";
import { formatBytes, formatDuration } from "../../lib/format";
import { jobMessage } from "../../lib/jobMessage";
import type { PendingQueue } from "../../lib/types";
import { useJobRunner } from "../../lib/useJobRunner";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { retryFailedLinks } from "../../stores/jobs";
import { useSettings } from "../../stores/settings";
import { AudioCodecField, BatchFormatField } from "./BatchFormatField";
import { BatchQueue } from "./BatchQueue";
import { clipSection } from "./ClipField";
import { DownloadOptions } from "./DownloadOptions";
import { ProbeResultPanel } from "./ProbeResultPanel";
import { QualityList } from "./QualityList";
import { SaveFields } from "./SaveFields";
import { probedForm, useDownloadForm } from "./store";
import { useDownloadSubtitles } from "./SubtitlesField";
import type { BatchItem, Mode, ProbeResult } from "./types";

const linesOf = (text: string) => text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
const isLink = (text: string) => /^https?:\/\/\S+$/i.test(text);

interface BatchResult {
  items: BatchItem[];
  succeeded: number;
  failed: number;
  skipped?: number;
  totalSize?: number;
  totalDuration?: number;
  outdir: string;
}

export default function DownloadPage() {
  const { t, i18n } = useTranslation();
  const notify = useNotify();
  const form = useDownloadForm();
  const outdir = useOutputDir(form.outdir);
  const lastBatch = form.lastBatch;
  const setLastBatch = (items: BatchItem[] | null) => form.set({ lastBatch: items });
  const [pending, setPending] = useState<PendingQueue | null>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const subtitles = useDownloadSubtitles();
  const embedMeta = useSettings((s) => s.settings?.downloadEmbedMeta ?? true);

  const probe = useJobRunner<ProbeResult>("download.probe", {
    onResult: (result) => {
      const current = useDownloadForm.getState();
      form.set(probedForm(result, current.restore, current));
    },
    onError: () => form.set({ restore: null }),
  });

  const download = useJobRunner<{ title: string; path: string; size: number; outdir: string }>("download");
  const batch = useJobRunner<BatchResult>("download.batch");

  const drafts = useMemo(() => linesOf(form.batchText), [form.batchText]);

  const serverOrder = queueOrder(batch.job);
  const [dragged, setDragged] = useState<{ order: number[]; base: number[] | undefined } | null>(null);
  const order = dragged && dragged.base === serverOrder ? dragged.order : serverOrder;

  const queue = useMemo<BatchItem[]>(() => {
    const items = new Map<number, BatchItem>();
    const source = (batch.job?.partials && batch.job.partials.length > 0 ? (batch.job.partials as BatchItem[]) : lastBatch) ?? [];
    source.forEach((p) => {
      const prev = items.get(p.index);
      items.set(p.index, {
        ...prev,
        ...p,
        thumbnail: p.thumbnail ?? prev?.thumbnail,
        uploader: p.uploader ?? prev?.uploader,
        length: p.length ?? prev?.length,
        height: p.height ?? prev?.height,
        ext: p.ext ?? prev?.ext,
        site: p.site ?? prev?.site,
      });
    });
    runningItems(batch.job).forEach((run, index) => {
      const cur = items.get(index);
      if (cur) {
        items.set(index, {
          ...cur,
          status: "running",
          percent: run.percent,
          speed: run.speed,
          eta: run.eta,
          downloaded: run.downloaded,
          total: run.total,
        });
      }
    });
    const list = Array.from(items.values());
    if (!order) return list;
    const position = new Map(order.map((index, at) => [index, at]));
    return list.sort((a, b) => (position.get(a.index) ?? Infinity) - (position.get(b.index) ?? Infinity) || a.index - b.index);
  }, [batch.job, lastBatch, order]);

  const failedItems = useMemo(() => queue.filter((i) => i.status === "error"), [queue]);
  const batchResult = batch.job?.result as Partial<BatchResult> | undefined;

  const endedItems = useMemo(() => {
    if (!batch.job || batch.job.status === "running") return undefined;
    const partials = (batch.job.partials as BatchItem[]) ?? [];
    const results = batchResult?.items;
    if (!results) return partials.length ? partials : undefined;
    const metaByIndex = new Map<number, BatchItem>();
    for (const p of partials) {
      const prev = metaByIndex.get(p.index);
      metaByIndex.set(p.index, {
        ...prev,
        ...p,
        thumbnail: p.thumbnail ?? prev?.thumbnail,
        uploader: p.uploader ?? prev?.uploader,
        length: p.length ?? prev?.length,
        height: p.height ?? prev?.height,
        ext: p.ext ?? prev?.ext,
        site: p.site ?? prev?.site,
      });
    }
    return results.map((item) => {
      const meta = metaByIndex.get(item.index);
      if (!meta) return item;
      return {
        ...item,
        thumbnail: item.thumbnail ?? meta.thumbnail,
        uploader: item.uploader ?? meta.uploader,
        length: item.length ?? meta.length,
        height: item.height ?? meta.height,
        ext: item.ext ?? meta.ext,
        site: item.site ?? meta.site,
      };
    });
  }, [batch.job, batchResult?.items]);
  useEffect(() => {
    if (endedItems?.length) useDownloadForm.getState().set({ lastBatch: endedItems });
  }, [endedItems]);

  useEffect(() => {
    if (batch.running) return;
    let current = true;
    api.download
      .pendingQueue()
      .then((saved) => current && setPending(saved))
      .catch(() => current && setPending(null));
    return () => {
      current = false;
    };
  }, [batch.running]);

  const runBatch = async (batchUrls: string[]) => {
    if (
      pending &&
      !(await confirm({
        title: t("download.pending.replaceTitle"),
        body: t("download.pending.replaceBody", { count: pending.urls.length }),
        confirmLabel: t("download.pending.replace"),
      }))
    )
      return null;
    setPending(null);
    setLastBatch(null);
    form.set({ tab: "batch" });
    return batch.start(() =>
      api.download.batch({
        urls: batchUrls,
        outdir,
        template: form.template,
        subtitles: subtitles.params,
        mode: form.batchMode,
        audioCodec: form.audioCodec,
        maxHeight: form.maxHeight,
        sponsorblock: form.sponsorblock,
      }),
    );
  };

  const retryFailed = () => {
    const jobId = batch.jobId;
    if (!jobId) return;
    batch
      .start(async () => {
        const id = await retryFailedLinks(jobId);
        if (id !== jobId) setLastBatch(null);
        return id;
      })
      .catch((err) => notify.error(errorMessage(t, err)));
  };

  const queueJobId = batch.job?.status === "running" ? batch.job.id : null;

  const reorderQueue = (next: number[]) => {
    if (!queueJobId) return;
    setDragged({ order: next, base: serverOrder });
    api.download.reorderBatch({ jobId: queueJobId, order: next }).catch((err) => notify.error(errorMessage(t, err)));
  };

  const skipItem = (index: number) => {
    if (!queueJobId) return;
    api.download.skipBatchItem({ jobId: queueJobId, index }).catch((err) => notify.error(errorMessage(t, err)));
  };

  const resumeQueue = () => {
    setLastBatch(null);
    setPending(null);
    form.set({ tab: "batch" });
    batch.start(() => api.download.resumeQueue()).catch((err) => notify.error(errorMessage(t, err)));
  };

  const discardQueue = () =>
    api.download
      .discardQueue()
      .then(() => setPending(null))
      .catch((err) => notify.error(errorMessage(t, err)));

  const queueView = form.tab === "batch";
  const activeJob = batch.running ? batch.job : download.running ? download.job : undefined;
  const running = probe.running || download.running || batch.running;
  const speed = activeJob?.extra.speed;
  const timeLeft = activeJob ? jobTimeLeft(activeJob, Date.now() / 1000) : null;
  const detail = [
    typeof speed === "number" && speed > 0 ? `${formatBytes(speed)}/s` : "",
    timeLeft ? t("common.eta", { time: formatDuration(timeLeft) }) : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const viewJob = queueView ? batch.job : probe.job?.status === "error" ? probe.job : download.job;
  const failedJob = viewJob?.status === "error" ? viewJob : null;
  const logs = (activeJob ?? viewJob)?.logs ?? [];

  const done = queue.filter((item) => item.status === "done");
  const totalSize = batchResult?.totalSize || done.reduce((sum, item) => sum + (item.size ?? 0), 0);
  const queueResult: ActionBarResult | null =
    batch.result && done.length > 0 && drafts.length === 0
      ? {
          title: t("download.summary", { done: done.length, total: queue.length }),
          detail: totalSize ? formatBytes(totalSize) : undefined,
          path: batch.result.outdir,
          folder: true,
          sourceToolId: "download",
        }
      : null;
  const singleResult: ActionBarResult | null = download.result
    ? {
        title: t("download.toast.done"),
        detail: download.result.size ? formatBytes(download.result.size) : undefined,
        path: download.result.path,
        sourceToolId: "download",
      }
    : null;
  const result = queueView ? queueResult : singleResult;

  // The result of a finished download gives way to the save settings once something about the next one changes.
  const choices = [
    form.formatId,
    form.mode,
    form.audioCodec,
    form.clip,
    form.clipStart,
    form.clipEnd,
    form.sponsorblock,
    subtitles.mode,
    embedMeta,
  ].join("|");
  const lastChoices = useRef(choices);
  useEffect(() => {
    if (lastChoices.current === choices) return;
    lastChoices.current = choices;
    if (!download.running) download.reset();
  }, [choices, download]);

  const runProbe = (link = form.url) => {
    const url = link.trim();
    if (!url) return;
    form.set({ tab: "single", url, probe: null, formatId: "" });
    if (!download.running) download.reset();
    probe.start(() => api.download.probe(url)).catch((err) => notify.error(errorMessage(t, err)));
  };

  const changeUrl = (url: string) => {
    if (queueView) {
      form.set({ url });
      return;
    }
    form.set({ url, probe: null, formatId: "", clip: false, clipStart: "", clipEnd: "" });
    if (!download.running) download.reset();
    if (probe.running) probe.cancel();
    probe.reset();
  };

  useEffect(() => {
    if (!useDownloadForm.getState().autoProbe) return;
    form.set({ autoProbe: false });
    runProbe();
  }, [form.autoProbe]); // eslint-disable-line react-hooks/exhaustive-deps -- probes once per auto-probe request

  const startBatch = (batchUrls: string[]) =>
    runBatch(batchUrls)
      .then((jobId) => jobId && form.set({ batchText: "" }))
      .catch((err) => notify.error(errorMessage(t, err)));

  const addDrafts = (urls: string[]) =>
    form.set({ tab: "batch", batchText: appendToQueue(useDownloadForm.getState().batchText, urls) });

  /** Links added just as the queue ended wait in the list for the next one. */
  const addToRunning = (jobId: string, urls: string[]) =>
    api.download
      .addToBatch({ jobId, urls })
      .then(({ success }) => !success && addDrafts(urls))
      .catch((err) => {
        addDrafts(urls);
        notify.error(errorMessage(t, err));
      });

  const addLinks = (urls: string[]) => {
    if (urls.length === 0) return;
    form.set({ tab: "batch", url: "" });
    if (batch.running && batch.jobId) addToRunning(batch.jobId, urls);
    else addDrafts(urls);
  };

  const paste = async () => {
    const lines = linesOf(await navigator.clipboard.readText().catch(() => ""));
    const links = lines.filter(isLink);
    if (links.length > 1 || (queueView && links.length > 0)) {
      addLinks(links);
    } else if (links.length === 1) {
      runProbe(links[0]);
    } else {
      if (lines.length > 0) changeUrl(lines[0]);
      urlRef.current?.focus();
    }
  };

  const pasteIntoField = (e: ClipboardEvent<HTMLInputElement>) => {
    const lines = linesOf(e.clipboardData.getData("text"));
    if (lines.length < 2) return;
    e.preventDefault();
    addLinks(lines);
  };

  const playlistEntries = form.probe?.isPlaylist ? (form.probe.entries ?? []) : [];
  const selectedUrls = playlistEntries.filter((_, i) => form.selectedEntries.includes(i)).map((e) => e.url);

  const startDownload = () => {
    if (queueView) {
      if (batch.running && batch.jobId) {
        form.set({ batchText: "" });
        addToRunning(batch.jobId, drafts);
      } else {
        startBatch(drafts);
      }
      return;
    }
    if (!form.probe) return;
    if (playlistEntries.length > 0) {
      if (selectedUrls.length === 0) return;
      runBatch(selectedUrls).catch((err) => notify.error(errorMessage(t, err)));
      return;
    }
    download
      .start(() =>
        api.download.start({
          url: form.probe!.url,
          formatId: form.formatId,
          outdir,
          template: form.template,
          mode: form.mode,
          audioCodec: form.audioCodec,
          title: form.probe!.title,
          subtitles: subtitles.params,
          sponsorblock: form.sponsorblock,
          section: clipSection(form.clip, form.clipStart, form.clipEnd, form.probe!.duration),
        }),
      )
      .catch((err) => notify.error(errorMessage(t, err)));
  };

  const canDownload = queueView
    ? drafts.length > 0 && !!outdir
    : !running && !!outdir && !!form.probe && !form.probe.redirect && (form.probe.isPlaylist ? selectedUrls.length > 0 : !!form.formatId);

  const media = !queueView && form.probe && !form.probe.isPlaylist && !form.probe.redirect ? form.probe : null;
  const playlist = !queueView && form.probe?.isPlaylist ? form.probe : null;
  const hasRows = queue.length > 0 || drafts.length > 0;

  const canClear =
    !running && !!(form.url || form.probe || form.batchText || lastBatch || download.job || batch.job || probe.job);

  const clearAll = () => {
    form.set({
      tab: "single",
      url: "",
      probe: null,
      formatId: "",
      selectedEntries: [],
      clip: false,
      clipStart: "",
      clipEnd: "",
      batchText: "",
      lastBatch: null,
    });
    probe.reset();
    download.reset();
    batch.reset();
    urlRef.current?.focus();
  };

  useToolShortcuts({ run: canDownload && startDownload, cancel: !activeJob && probe.running && probe.cancel });

  const modes: Array<{ value: Mode; label: string }> = [
    { value: "video", label: t("download.modeVideo") },
    { value: "audio", label: t("download.modeAudio") },
  ];
  if (media && (form.mode === "muxed" || media.formats.muxed.some((f) => f.kind === "muxed")))
    modes.push({ value: "muxed", label: t("download.modeMuxed") });

  const changeMode = (mode: Mode) =>
    form.set({
      batchMode: mode === "audio" ? "audio" : "video",
      ...(media && { mode, formatId: media.formats[mode][0]?.id ?? "" }),
    });

  const ctaLabel = queueView
    ? batch.running
      ? t("download.addToBatch")
      : t("download.downloadAll")
    : playlist
      ? selectedUrls.length < playlistEntries.length
        ? t("download.downloadSelected", { count: selectedUrls.length, total: playlistEntries.length })
        : t("download.downloadPlaylist", { count: playlistEntries.length })
      : t("download.download");

  const canRetry = queueView && failedItems.length > 0 && !!batch.jobId && !probe.running && !download.running;
  const urlLabel = queueView ? t("download.queuePlaceholder") : t("download.urlPlaceholder");
  const typedUrl = form.url.trim();

  const pasteButton = (
    <UiButton variant="primary" onClick={paste}>
      <ClipboardIcon size={14} />
      {t("download.paste")}
    </UiButton>
  );

  const pendingQueue = pending && !batch.running && (
    <div className="ui-dl-pending" title={pending.options.outdir}>
      <span>{t("download.pending.title", { count: pending.urls.length })}</span>
      <UiButton size="sm" onClick={resumeQueue}>
        <PlayIcon size={12} />
        {t("download.pending.resume")}
      </UiButton>
      <UiButton size="sm" variant="subtle" onClick={discardQueue}>
        {t("download.pending.discard")}
      </UiButton>
    </div>
  );

  const queueStage = hasRows ? (
    <>
      {pendingQueue}
      <BatchQueue
        queue={queue}
        running={batch.running}
        drafts={drafts}
        onRemoveDraft={(url) => form.set({ batchText: drafts.filter((d) => d !== url).join("\n") })}
        onReorder={queueJobId ? reorderQueue : undefined}
        onSkip={queueJobId ? skipItem : undefined}
      />
    </>
  ) : (
    <div className="ui-dl-empty">
      <span className="ui-icon-tile">
        <JobsListIcon size={20} />
      </span>
      <div className="ui-dl-empty-texts">
        <strong>{t("download.queueEmpty")}</strong>
        <span>{t("download.queueEmptyHint")}</span>
      </div>
      {pasteButton}
      {pendingQueue}
    </div>
  );

  const singleStage = probe.running ? (
    <div className="ui-dl-empty">
      <Spinner size="small" />
      <div className="ui-dl-empty-texts">
        <strong>{t("download.status.probing")}</strong>
      </div>
      <UiButton onClick={probe.cancel}>{t("common.cancel")}</UiButton>
    </div>
  ) : playlist ? (
    <ProbeResultPanel probe={playlist} />
  ) : media ? (
    <section className="ui-dl-media">
      <div className="ui-dl-media-head">
        <span className="ui-dl-media-thumb">
          {media.thumbnail ? <img src={media.thumbnail} alt="" /> : <VideoIcon size={28} />}
          {!!media.duration && <span className="ui-dl-time">{formatDuration(media.duration)}</span>}
        </span>
        <div className="ui-dl-media-meta">
          <h2>{media.title}</h2>
          <span className="ui-muted">
            {[
              media.uploader,
              media.viewCount != null &&
                t("download.views", { count: media.viewCount, views: media.viewCount.toLocaleString(i18n.language) }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
      </div>
      <QualityList
        key={`${media.url} ${form.mode}`}
        formats={media.formats[form.mode]}
        all={media.formats}
        value={form.formatId}
        onChange={(formatId) => form.set({ formatId })}
      />
    </section>
  ) : form.probe?.redirect ? (
    <div className="ui-dl-empty">
      <div className="ui-dl-empty-texts">
        <strong>{t("download.photosTitle")}</strong>
      </div>
      <UiButton variant="primary" onClick={() => form.probe && openLink({ url: form.probe.url, target: "instagram" })}>
        <ArrowRightIcon size={14} />
        {t("download.openInPhotos")}
      </UiButton>
    </div>
  ) : (
    <div className="ui-dl-empty">
      <span className="ui-icon-tile">
        <LinkIcon size={20} />
      </span>
      <div className="ui-dl-empty-texts">
        <strong>{t("download.emptyTitle")}</strong>
        <span>{t("download.emptyBody")}</span>
      </div>
      {!typedUrl && pasteButton}
      {pendingQueue}
    </div>
  );

  return (
    <ToolPage toolId="download">
      <div className="ui-dl-page">
        <div className="ui-dl-hero">
          <div className="ui-dl-url-row">
            <LinkIcon size={16} className="ui-dim" />
            <input
              ref={urlRef}
              className="ui-dl-url"
              value={form.url}
              placeholder={urlLabel}
              aria-label={urlLabel}
              onChange={(e) => changeUrl(e.target.value)}
              onPaste={pasteIntoField}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.ctrlKey || e.metaKey) return;
                if (queueView) addLinks(linesOf(form.url));
                else if (!probe.running) runProbe();
              }}
            />
            {canClear && (
              <UiButton
                size="sm"
                variant="subtle"
                iconOnly
                onClick={clearAll}
                title={t("common.clear")}
                aria-label={t("common.clear")}
              >
                <XIcon size={14} />
              </UiButton>
            )}
            {queueView && hasRows && !typedUrl && (
              <UiButton size="sm" variant="subtle" onClick={paste}>
                <ClipboardIcon size={13} />
                {t("download.pasteShort")}
              </UiButton>
            )}
            {queueView && typedUrl && (
              <UiButton onClick={() => addLinks(linesOf(form.url))}>
                <PlusIcon size={14} />
                {t("common.add")}
              </UiButton>
            )}
            {!queueView && typedUrl && !form.probe && !probe.running && (
              <UiButton variant="primary" onClick={() => runProbe()}>
                <SearchIcon size={14} />
                {t("download.check")}
              </UiButton>
            )}
          </div>

          <div className="ui-dl-toolbar">
            <UiSegmented<Mode>
              ariaLabel={t("download.batchFormat.mode")}
              value={media ? form.mode : form.batchMode}
              onChange={changeMode}
              options={modes}
            />
            {media ? form.mode === "audio" && <AudioCodecField /> : <BatchFormatField several={queueView || !!playlist} />}
            <button
              type="button"
              className={`ui-dl-toggle${queueView ? " is-on" : ""}`}
              aria-pressed={queueView}
              onClick={() => form.set({ tab: queueView ? "single" : "batch" })}
            >
              <JobsListIcon size={14} />
              {t("download.batch")}
            </button>
          </div>
        </div>

        {failedJob && (
          <Notice error title={failedJob === probe.job ? t("download.toast.probeError") : t("download.toast.error")}>
            {jobMessage(t, failedJob)}
          </Notice>
        )}

        <div className="ui-dl-grid">
          <div className="ui-dl-stage">{queueView ? queueStage : singleStage}</div>
          <DownloadOptions subtitles={subtitles} single={!queueView && !playlist} />
        </div>

        {logs.length > 0 && <LogPanel logs={logs} />}
      </div>

      <ActionBar
        job={activeJob}
        detail={detail}
        result={result}
        fields={<SaveFields single={!!media} />}
        dismissible={false}
        onCancel={batch.running ? batch.cancel : download.cancel}
      >
        {canRetry && (
          <UiButton onClick={retryFailed}>
            <ArrowClockwise16Regular />
            {t("download.retryFailed", { count: failedItems.length })}
          </UiButton>
        )}
        {result && !activeJob && (
          <UiButton variant="accent" onClick={clearAll}>
            {t("download.nextLink")}
          </UiButton>
        )}
        {(activeJob ? canDownload : !result) && (
          <RunButton
            icon={queueView && batch.running ? <Add16Regular /> : <ArrowDownload16Regular />}
            disabled={!canDownload}
            onClick={startDownload}
          >
            {ctaLabel}
          </RunButton>
        )}
      </ActionBar>
    </ToolPage>
  );
}
