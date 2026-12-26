"""Pictures of any file the app works with: a small one for lists and the full one for the preview window."""

from pathlib import Path
from typing import Any, Dict

from backend.core import media_server
from backend.core.errors import AppError, MissingFile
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


def picture(path: str) -> Dict[str, str]:
    """The image itself, still moving if it is an animation, or the first page of a PDF large enough to read."""
    p = Path(path)
    if not p.is_file():
        raise MissingFile(path)
    suffix = p.suffix.lower()
    if suffix == ".pdf":
        return {"url": pdf.render_page(path, 0)}
    if suffix in media_server.BROWSER_IMAGES:
        return {"url": media_server.file_url(p)}
    return {"url": image_editor.load_preview(path)["dataUrl"]}
