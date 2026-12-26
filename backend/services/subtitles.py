"""Subtitles drawn into a film's picture.

The lines become an ASS script that FFmpeg's libass renders. Sizes are shares of the picture's
shorter side, the same as in the window's preview, so the film looks the way it did there.
"""

import re
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Iterable, List

from backend.core.errors import AppError
from backend.core.ffmpeg import probe_media
from backend.core.jobs import JobContext
from backend.core.paths import cache_dir, unique_path
from backend.services import media_convert
from backend.services.transcribe import Cue, cues_from

FONT = "Segoe UI Semibold"
# libass sizes text by the height of a line, CSS by the em; a line of Segoe UI is 1.33 em high.
LINE_HEIGHT = 1.33
MARGIN = 0.05
PLATE_PADDING = 0.3
OUTLINE = 0.06


@dataclass(frozen=True)
class Look:
    size: float = 0.055
    top: bool = False
    plate: bool = True

    @staticmethod
    def from_dict(params: Dict[str, Any]) -> "Look":
        return Look(
            size=max(0.02, min(0.15, float(params.get("size") or 0.055))),
            top=params.get("position") == "top",
            plate=bool(params.get("background", True)),
        )


def _time(seconds: float) -> str:
    cs = max(0, int(round(seconds * 100)))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def _text(text: str) -> str:
    # A word joiner after a backslash keeps "C:\Nowy" from being read as a line break.
    escaped = text.strip().replace("\\", "\\\u2060").replace("{", "\\{").replace("}", "\\}")
    return "\\N".join(line.strip() for line in escaped.splitlines())


def to_ass(cues: Iterable[Cue], look: Look, width: int, height: int) -> str:
    em = look.size * min(width, height)
    margin = round(MARGIN * min(width, height))
    # Border style 4 draws one box in the back colour around all the lines, padded by the shadow.
    border = f"4,0,{PLATE_PADDING * em:.1f}" if look.plate else f"1,{OUTLINE * em:.1f},0"
    style = ",".join([
        "Default", FONT, f"{em * LINE_HEIGHT:.1f}",
        "&H00FFFFFF", "&H00FFFFFF", "&H00000000", "&H47000000",
        "0,0,0,0", "100,100,0,0", border, "8" if look.top else "2", f"{margin},{margin},{margin}", "1",
    ])
    lines = [f"Dialogue: 0,{_time(c.start)},{_time(c.end)},Default,,0,0,0,,{_text(c.text)}" for c in cues]
    return "\n".join([
        "[Script Info]",
        "ScriptType: v4.00+",
        f"PlayResX: {width}",
        f"PlayResY: {height}",
        "WrapStyle: 0",
        "ScaledBorderAndShadow: yes",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
        "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, "
        "Alignment, MarginL, MarginR, MarginV, Encoding",
        f"Style: {style}",
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
        *lines,
        "",
    ])


def filter_path(path: Path) -> str:
    """``path`` as a filter option: escaped once for the option and once for the filter graph."""
    option = re.sub(r"([\\':])", r"\\\1", path.as_posix())
    return re.sub(r"([\\'\[\],;])", r"\\\1", option)


def burn(ctx: JobContext, params: Dict[str, Any], hardware: bool = True) -> Dict[str, Any]:
    """Job: a copy of the film with ``lines`` drawn into the picture; the sound is copied when it can be."""
    source = Path(params["path"])
    info = probe_media(str(source), thumbnail=False)
    if not info["hasVideo"]:
        raise AppError("errors.noVideo", file=source.name)
    cues: List[Cue] = cues_from(params["lines"])
    fmt = "mkv" if source.suffix.lower() == ".mkv" else "mp4"
    out_dir = Path(params["outputDir"])
    out_dir.mkdir(parents=True, exist_ok=True)
    out = unique_path(out_dir / f"{source.stem}_subtitled.{fmt}")

    script = cache_dir() / f"subtitles_{uuid.uuid4().hex[:10]}.ass"
    look = Look.from_dict(params.get("look") or {})
    script.write_text(to_ass(cues, look, info["width"], info["height"]), encoding="utf-8")
    opts = media_convert.Options(
        format=fmt,
        quality="high",
        copy_audio=True,
        video_filter=f"ass={filter_path(script)}",
        status="transcribe.status.burning",
    )
    ctx.progress(0, opts.status)
    try:
        media_convert.convert_file(ctx, source, out, opts, 0, 100, hardware)
    finally:
        script.unlink(missing_ok=True)
    ctx.progress(100, "transcribe.status.done")
    return {"outPath": str(out), "bytes": out.stat().st_size}
