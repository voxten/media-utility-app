"""Films and recordings played in the window.

The WebView plays common files as they are. For the others (AVI, WMV, HEVC, AC-3…) it gets short
pieces converted on the way, which start quickly even in a long film.
"""

import uuid
from pathlib import Path
from typing import Any, Dict, Optional

from backend.core import media_server
from backend.core.errors import AppError
from backend.core.ffmpeg import probe_media, resolve_binary, run_capture
from backend.core.paths import cache_dir

CLIP_SECONDS = 30.0
CLIP_HEIGHT = 540
CLIP_TIMEOUT = 120

_CONTAINERS = {"mov", "mp4", "m4a", "matroska", "webm", "mp3", "wav", "ogg", "flac", "aac"}
_VIDEO_CODECS = {"h264", "vp8", "vp9", "av1"}
_AUDIO_CODECS = {"aac", "mp3", "opus", "vorbis", "flac", "pcm_s16le", "pcm_s24le"}


def _playable(info: Dict[str, Any]) -> bool:
    tracks = info["audioTracks"]
    return (
        bool(_CONTAINERS & set(str(info["format"]).split(",")))
        and (not info["hasVideo"] or info["videoCodec"] in _VIDEO_CODECS)
        and (not tracks or tracks[0]["codec"] in _AUDIO_CODECS)
    )


def source(path: str) -> Dict[str, Optional[str]]:
    """The URL of the file itself, or None when it has to be played in converted pieces."""
    info = probe_media(path, thumbnail=False)
    return {"url": media_server.file_url(path) if _playable(info) else None}


def clip(path: str, start_sec: float) -> Dict[str, Any]:
    """A piece of the film from ``start_sec``, small and quick to convert."""
    start = max(0.0, float(start_sec))
    out = cache_dir() / f"playback_{uuid.uuid4().hex[:10]}.mp4"
    proc = run_capture(
        [
            resolve_binary("ffmpeg"), "-y", "-v", "error",
            "-ss", f"{start:.3f}", "-t", f"{CLIP_SECONDS:.3f}", "-i", str(path),
            "-map", "0:V:0?", "-map", "0:a:0?",
            "-vf", f"scale=-2:min({CLIP_HEIGHT}\\,trunc(ih/2)*2)",
            "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "128k", "-ac", "2",
            "-movflags", "+faststart", str(out),
        ],
        timeout=CLIP_TIMEOUT,
    )
    if proc.returncode != 0 or not out.is_file():
        out.unlink(missing_ok=True)
        raise AppError("errors.mediaUnreadable", file=Path(path).name)
    return {"url": media_server.slot_url("playback", out), "startSec": round(start, 3), "duration": CLIP_SECONDS}
