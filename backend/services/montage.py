"""Joins clips cut out of films into one film.

Every clip is brought to one picture size, frame rate and sound format, and its picture and sound are
made exactly as long as the cut, so nothing drifts apart further into the film.
"""

import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Tuple

from backend.core import encoders
from backend.core.errors import AppError, MissingFile
from backend.core.ffmpeg import probe_media, run_ffmpeg
from backend.core.jobs import JobContext
from backend.core.paths import unique_path
from backend.services import media_convert

FORMATS = ("mp4", "mkv", "webm")
ASPECTS: Dict[str, Tuple[int, int]] = {"16_9": (16, 9), "9_16": (9, 16), "1_1": (1, 1)}
FADE_SECONDS = 0.5
MIN_CLIP_SECONDS = 0.1
# All clips go into one FFmpeg command, and Windows limits how long a command can be.
MAX_CLIPS = 40
MAX_SHORT_SIDE = 2160
MAX_FPS = 60
SAMPLE_RATE = 48000


@dataclass(frozen=True)
class Clip:
    path: Path
    start: float
    length: float
    info: Dict[str, Any]


def _load(params: List[Dict[str, Any]]) -> List[Clip]:
    if not params:
        raise ValueError("No clips to join")
    if len(params) > MAX_CLIPS:
        raise AppError("errors.tooManyClips", count=MAX_CLIPS)
    probed: Dict[str, Dict[str, Any]] = {}
    clips = []
    for item in params:
        path = Path(item["path"])
        if not path.is_file():
            raise MissingFile(path)
        if str(path) not in probed:
            probed[str(path)] = probe_media(str(path), thumbnail=False)
        info = probed[str(path)]
        if not info["hasVideo"]:
            raise AppError("errors.noVideo", file=path.name)
        start = max(0.0, float(item.get("start") or 0))
        end = min(float(item.get("end") or info["duration"]), info["duration"])
        clips.append(Clip(path, start, max(MIN_CLIP_SECONDS, end - start), info))
    return clips


def picture_size(clips: List[Clip], aspect: str) -> Tuple[int, int]:
    """The film's picture: the shape of ``aspect`` with the sharpest clip's shorter side."""
    side = min(MAX_SHORT_SIDE, max(min(c.info["width"], c.info["height"]) for c in clips))
    across, down = ASPECTS[aspect]
    unit = side / min(across, down) / 2
    return max(1, round(across * unit)) * 2, max(1, round(down * unit)) * 2


def frame_rate(clips: List[Clip]) -> int:
    return max(1, min(MAX_FPS, round(max(c.info["fps"] for c in clips))))


def fades(clips: List[Clip]) -> List[float]:
    """Length of each crossfade; short clips get shorter ones, so two never overlap."""
    return [min(FADE_SECONDS, a.length / 2, b.length / 2) for a, b in zip(clips, clips[1:])]


def film_length(clips: List[Clip], fade: bool) -> float:
    return sum(c.length for c in clips) - (sum(fades(clips)) if fade else 0.0)


def filter_graph(clips: List[Clip], params: Dict[str, Any]) -> str:
    """The graph from all the inputs to ``[v]`` and, unless muted, ``[a]``."""
    width, height = picture_size(clips, params["aspect"])
    size = f"{width}:{height}"
    fit = (
        f"scale={size}:force_original_aspect_ratio=increase:flags=lanczos,crop={size}"
        if params.get("fill")
        else f"scale={size}:force_original_aspect_ratio=decrease:flags=lanczos,pad={size}:(ow-iw)/2:(oh-ih)/2"
    )
    sound = not params.get("mute")
    parts = []
    for i, clip in enumerate(clips):
        cut = f"{clip.length:.3f}"
        parts.append(
            f"[{i}:{clip.info['videoIndex']}]setpts=PTS-STARTPTS,{fit},setsar=1,fps={frame_rate(clips)},format=yuv420p,"
            f"tpad=stop=-1:stop_mode=clone,trim=0:{cut},settb=AVTB[v{i}]"
        )
        if not sound:
            continue
        if clip.info["hasAudio"]:
            loudness = f"{media_convert.LOUDNORM}," if params.get("normalize") else ""
            source = f"[{i}:a:0]asetpts=PTS-STARTPTS,{loudness}aresample={SAMPLE_RATE},"
        else:
            source = f"anullsrc=r={SAMPLE_RATE}:cl=stereo,"
        parts.append(f"{source}aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=0:{cut}[a{i}]")

    if len(clips) == 1:
        parts.append("[v0]null[v]")
        if sound:
            parts.append("[a0]anull[a]")
    elif params.get("fade"):
        video, audio, length = "v0", "a0", clips[0].length
        for i, duration in enumerate(fades(clips), 1):
            last = i == len(clips) - 1
            next_video, next_audio = ("v", "a") if last else (f"x{i}", f"y{i}")
            offset = length - duration
            parts.append(f"[{video}][v{i}]xfade=transition=fade:duration={duration:.3f}:offset={offset:.3f}[{next_video}]")
            if sound:
                parts.append(f"[{audio}][a{i}]acrossfade=d={duration:.3f}[{next_audio}]")
            video, audio, length = next_video, next_audio, offset + clips[i].length
    else:
        streams = "".join(f"[v{i}][a{i}]" if sound else f"[v{i}]" for i in range(len(clips)))
        parts.append(f"{streams}concat=n={len(clips)}:v=1:a={int(sound)}[v]{'[a]' if sound else ''}")
    return ";".join(parts)


def build_args(clips: List[Clip], params: Dict[str, Any], encoder: str, out: Path) -> List[str]:
    fmt = params["format"]
    args: List[str] = []
    for clip in clips:
        args += ["-ss", f"{clip.start:.3f}", "-t", f"{clip.length:.3f}", "-i", str(clip.path)]
    args += ["-filter_complex", filter_graph(clips, params), "-map", "[v]"]
    args += media_convert.quality_args(encoder, "high")
    if params.get("mute"):
        args += ["-an"]
    else:
        args += ["-map", "[a]", "-c:a", "libopus" if fmt == "webm" else "aac", "-b:a", "192k"]
    return args + ["-map_metadata", "-1", "-map_chapters", "-1", *media_convert.container_args(fmt), str(out)]


def run(ctx: JobContext, params: Dict[str, Any], hardware: bool = True) -> Dict[str, Any]:
    if params["format"] not in FORMATS or params["aspect"] not in ASPECTS:
        raise ValueError("Unsupported format or aspect ratio")
    t0 = time.monotonic()
    ctx.progress(0, "montage.status.joining")
    clips = _load(params["clips"])
    for name in sorted({c.path.name for c in clips if c.info["hdr"]}):
        ctx.log("media_convert.log.hdrLost", "warning", file=name)
    out = unique_path(Path(params["outPath"]))
    out.parent.mkdir(parents=True, exist_ok=True)
    seconds = film_length(clips, bool(params.get("fade")))

    def encode(encoder: str) -> bool:
        run_ffmpeg(ctx, build_args(clips, params, encoder, out), seconds, out_path=out, status_key="montage.status.joining")
        return True

    codec = "vp9" if params["format"] == "webm" else "h264"
    card = encoders.hardware_encoder(codec) if hardware and codec in encoders.CODECS else None
    encoder = media_convert.encode_on(ctx, out.name, card, media_convert.CPU_ENCODERS[codec], encode, encode)
    ctx.progress(100, "montage.status.done")
    width, height = picture_size(clips, params["aspect"])
    return {
        "outPath": str(out),
        "clips": len(clips),
        "duration": round(seconds, 2),
        "width": width,
        "height": height,
        "bytes": out.stat().st_size,
        "encoder": encoder,
        "elapsed": round(time.monotonic() - t0, 1),
    }
