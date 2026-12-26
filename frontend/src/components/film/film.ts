// Playback of a film from disk. The window plays most files directly; the rest arrive as short converted
// pieces, so every position is a second of the film, wherever the loaded piece starts.
// The state lives outside React: the time changes on every frame and only the playhead should follow it.

import { createStore, type StoreApi } from "zustand/vanilla";
import { api } from "../../lib/bridge";
import { reportError } from "../../lib/errors";
import type { VideoInfo } from "../../lib/types";

const PIECE_DELAY_MS = 250;

export interface FilmState {
  url: string | null;
  /** Second of the film at which `url` starts. */
  base: number;
  time: number;
  playing: boolean;
  loading: boolean;
  failed: boolean;
}

export interface Film {
  store: StoreApi<FilmState>;
  open: (media: { path: string; duration: number } | null, at?: number) => void;
  /** Plays only this part, from its start again after its end; null plays the whole film. */
  setRange: (range: { start: number; end: number } | null) => void;
  seek: (sec: number) => void;
  toggle: () => void;
  pause: () => void;
  attach: (video: HTMLVideoElement | null) => void;
}

const EMPTY: FilmState = { url: null, base: 0, time: 0, playing: false, loading: false, failed: false };

/** Whether there is a film to show; otherwise only the sound is played. */
export const hasPicture = (media: VideoInfo) => media.hasVideo && media.width > 0 && media.height > 0;

export function createFilm(): Film {
  const store = createStore<FilmState>(() => EMPTY);
  let path: string | null = null;
  let duration = 0;
  let video: HTMLVideoElement | null = null;
  let inPieces = false;
  let pieceEnd = 0;
  let request = 0;
  let timer = 0;
  let frame = 0;
  let range: { start: number; end: number } | null = null;

  const fail = (err: unknown) => {
    store.setState({ loading: false, playing: false, failed: true });
    reportError("playback", err);
  };

  const openPiece = (at: number) => {
    if (!path) return;
    const id = ++request;
    store.setState({ loading: true });
    api.playback
      .clip(path, at)
      .then((piece) => {
        if (id !== request) return;
        pieceEnd = piece.startSec + piece.duration;
        store.setState({ url: piece.url, base: piece.startSec });
      })
      .catch((err) => id === request && fail(err));
  };

  const switchToPieces = () => {
    if (inPieces) return fail(video?.error?.message ?? "The film cannot be played");
    inPieces = true;
    openPiece(store.getState().time);
  };

  const seek = (sec: number) => {
    const time = Math.max(0, sec);
    const { base, url } = store.getState();
    store.setState({ time });
    window.clearTimeout(timer);
    if (inPieces && (time < base || time >= pieceEnd)) timer = window.setTimeout(() => openPiece(time), PIECE_DELAY_MS);
    else if (video && url && video.readyState > 0) video.currentTime = time - base;
  };

  const pause = () => {
    store.setState({ playing: false });
    video?.pause();
  };

  const follow = () => {
    cancelAnimationFrame(frame);
    if (!video || video.paused) return;
    const time = store.getState().base + video.currentTime;
    if (range && time >= range.end) {
      pause();
      seek(range.start);
      return;
    }
    store.setState({ time });
    frame = requestAnimationFrame(follow);
  };

  const play = () => {
    store.setState({ playing: true });
    video?.play().catch(() => undefined);
  };

  const listeners: Partial<Record<keyof HTMLMediaElementEventMap, () => void>> = {
    loadedmetadata: () => {
      if (!video) return;
      const { time, base, playing } = store.getState();
      video.currentTime = Math.max(0, time - base);
      store.setState({ loading: false });
      if (playing) play();
    },
    play: follow,
    pause: () => {
      if (video && !video.ended && !store.getState().loading) store.setState({ playing: false });
    },
    ended: () => {
      const { playing } = store.getState();
      if (inPieces && playing && pieceEnd < duration) {
        store.setState({ time: pieceEnd });
        openPiece(pieceEnd);
      } else {
        store.setState({ playing: false });
        seek(range?.start ?? 0);
      }
    },
    error: () => {
      if (store.getState().url) switchToPieces();
    },
  };

  return {
    store,
    seek,
    pause,
    open: (next, at = 0) => {
      path = next?.path ?? null;
      duration = next?.duration ?? 0;
      inPieces = false;
      const id = ++request;
      window.clearTimeout(timer);
      video?.pause();
      store.setState({ ...EMPTY, time: at, loading: !!next });
      if (!next) return;
      api.playback
        .source(next.path)
        .then(({ url }) => {
          if (id !== request) return;
          if (url) store.setState({ url });
          else switchToPieces();
        })
        .catch((err) => id === request && fail(err));
    },
    setRange: (next) => {
      range = next;
    },
    toggle: () => {
      const { playing, time } = store.getState();
      if (playing) return pause();
      if (range && (time < range.start || time >= range.end - 0.05)) seek(range.start);
      play();
    },
    attach: (next) => {
      for (const [name, listener] of Object.entries(listeners)) {
        video?.removeEventListener(name, listener);
        next?.addEventListener(name, listener);
      }
      if (!next) cancelAnimationFrame(frame);
      video = next;
    },
  };
}
