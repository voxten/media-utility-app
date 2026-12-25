"""One small picture of any file the app works with, for file lists and the Home page."""

from pathlib import Path
from typing import Any, Dict

from backend.core.errors import AppError
from backend.core.ffmpeg import probe_media
from backend.services import image_editor, pdf

VIDEO_SUFFIXES = frozenset({".mp4", ".mkv", ".mov", ".avi", ".webm", ".flv", ".wmv", ".ts", ".m4v"})


def thumbnail(path: str) -> Dict[str, Any]:
    """An image itself, a frame of a video or the first page of a PDF; raises when there is no picture."""
    p = Path(path)
    suffix = p.suffix.lower()
    if suffix == ".pdf":
        return pdf.thumbnail(path)
    if suffix not in VIDEO_SUFFIXES:
        return image_editor.thumbnail(path)
    info = probe_media(path)
    if not info["thumbnail"]:
        raise AppError("errors.mediaUnreadable", file=p.name)
    return {
        "width": info["width"],
        "height": info["height"],
        "format": suffix.lstrip(".").upper(),
        "size": info["size"],
        "dataUrl": info["thumbnail"],
    }
