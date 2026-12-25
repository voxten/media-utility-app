// Ruler, subtitle blocks and the sound under them. Drag a block to move it or its edge to retime it;
// click or drag anywhere else to move through the film.

import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import type { Film } from "../../components/film/film";
import {
  drawRuler,
  peakAt,
  prepareCanvas,
  RULER_HEIGHT,
  TimelineControls,
  useTimelineStyles,
  useTimelineTheme,
  useTimelineViewport,
  type TimelineViewport,
} from "../../components/timeline/timelineCore";
import type { WaveformData } from "../../lib/types";
import { lineAt, movedLine, type LinePart, type SubtitleLine } from "./lines";

const BLOCK_TOP = RULER_HEIGHT + 4;
const BLOCK_HEIGHT = 30;
const WAVE_TOP = BLOCK_TOP + BLOCK_HEIGHT + 4;
const WAVE_HEIGHT = 44;
const HEIGHT = WAVE_TOP + WAVE_HEIGHT;
const EDGE = 7;
const TEXT_PADDING = 8;
const MIN_TEXT_WIDTH = 26;
const VISIBLE_SECONDS = 20;

interface SubtitleTimelineProps {
  film: Film;
  duration: number;
  lines: SubtitleLine[];
  wave: WaveformData | null;
  onRetime: (id: number, times: { start: number; end: number }) => void;
}

export function SubtitleTimeline({ film, duration, lines, wave, onRetime }: SubtitleTimelineProps) {
  const styles = useTimelineStyles();
  const theme = useTimelineTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useTimelineViewport(canvasRef, duration, VISIBLE_SECONDS);
  const { width, scroll, pxPerSec } = view;
  const current = useStore(film.store, (s) => lineAt(lines, s.time)?.id);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0) return;
    const ctx = prepareCanvas(canvas, width, HEIGHT, theme);
    if (!ctx) return;
    drawRuler(ctx, view, theme);

    if (wave) {
      ctx.fillStyle = theme.colorNeutralForeground4;
      const middle = WAVE_TOP + WAVE_HEIGHT / 2;
      for (let x = 0; x < width; x += 2) {
        const peak = peakAt(wave, duration, (scroll + x) / pxPerSec, (scroll + x + 2) / pxPerSec);
        const half = Math.max(0.5, (peak * WAVE_HEIGHT) / 2 - 2);
        ctx.fillRect(x, middle - half, 1, half * 2);
      }
    }

    ctx.font = `12px ${theme.fontFamilyBase}`;
    ctx.textBaseline = "middle";
    for (const line of lines) {
      const x = line.start * pxPerSec - scroll;
      const blockWidth = Math.max(2, (line.end - line.start) * pxPerSec - 1);
      if (x > width || x + blockWidth < 0) continue;
      const active = line.id === current;
      ctx.beginPath();
      ctx.roundRect(x, BLOCK_TOP, blockWidth, BLOCK_HEIGHT, Math.min(6, blockWidth / 2));
      ctx.fillStyle = active ? theme.colorBrandBackground2 : theme.colorNeutralBackground4Selected;
      ctx.fill();
      if (active) {
        ctx.strokeStyle = theme.colorBrandStroke1;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      if (blockWidth < MIN_TEXT_WIDTH) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + TEXT_PADDING, BLOCK_TOP, blockWidth - TEXT_PADDING * 2, BLOCK_HEIGHT);
      ctx.clip();
      ctx.fillStyle = theme.colorNeutralForeground1;
      ctx.fillText(line.text, Math.max(x, 0) + TEXT_PADDING, BLOCK_TOP + BLOCK_HEIGHT / 2);
      ctx.restore();
    }
  }, [view, width, scroll, pxPerSec, theme, wave, duration, lines, current]);

  const hit = (x: number, y: number): { line: SubtitleLine; part: LinePart } | null => {
    if (y < BLOCK_TOP || y > BLOCK_TOP + BLOCK_HEIGHT) return null;
    const sec = (scroll + x) / pxPerSec;
    const line = lineAt(lines, sec);
    if (!line) return null;
    const edge = Math.min(EDGE, ((line.end - line.start) * pxPerSec) / 4);
    if ((sec - line.start) * pxPerSec <= edge) return { line, part: "start" };
    if ((line.end - sec) * pxPerSec <= edge) return { line, part: "end" };
    return { line, part: "whole" };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    canvas.setPointerCapture(e.pointerId);
    const target = hit(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
    const pressedAt = (scroll + e.nativeEvent.offsetX) / pxPerSec;
    const startX = e.clientX;
    const seek = (sec: number) => film.seek(Math.max(0, Math.min(duration, sec)));
    film.pause();
    seek(target ? target.line.start : pressedAt);

    const onMove = (ev: PointerEvent) => {
      const delta = ((ev.clientX - startX) / pxPerSec) * (ev.shiftKey ? 0.1 : 1);
      if (!target) return seek(pressedAt + delta);
      const { line, part } = target;
      const times = movedLine(lines, line, part, (part === "end" ? line.end : line.start) + delta, duration);
      onRetime(line.id, times);
      seek(part === "end" ? Math.max(times.start, times.end - 0.05) : times.start);
    };
    const onUp = () => {
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
  };

  return (
    <div className={styles.root}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        onPointerDown={onPointerDown}
        onPointerMove={(e) => {
          if (e.buttons !== 0) return;
          const target = hit(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
          e.currentTarget.style.cursor = !target ? "pointer" : target.part === "whole" ? "grab" : "ew-resize";
        }}
      />
      <Playhead film={film} view={view} />
      <TimelineControls view={view} />
    </div>
  );
}

/** Follows the film by itself, so the canvas under it is not drawn again for every frame. */
function Playhead({ film, view }: { film: Film; view: TimelineViewport }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const place = () => {
      const { time } = film.store.getState();
      view.reveal(time);
      const x = time * view.pxPerSec - view.scroll;
      if (!ref.current) return;
      ref.current.style.transform = `translateX(${x}px)`;
      ref.current.hidden = x < 0 || x > view.width;
    };
    place();
    return film.store.subscribe((now, before) => {
      if (now.time !== before.time) place();
    });
  }, [film, view]);
  return <div ref={ref} className="ui-playhead" style={{ height: HEIGHT }} />;
}
