"""Running a finished job again from the bridge call that started it, saved in the history as JSON.

Only the calls listed in ``INPUTS`` can run again. Each entry names the local files the call reads,
which must still exist. Cookies are never part of a saved call: the bridge reads them from the
settings when the job starts.
"""

from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from backend.core.errors import AppError

Args = List[Any]


def _paths(value: Any) -> List[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, list):
        return [v for v in value if isinstance(v, str)]
    return []


def _first_arg(args: Args) -> List[str]:
    return _paths(args[0]) if args else []


def _params(*keys: str) -> Callable[[Args], List[str]]:
    """Paths under ``keys`` of the call's first argument, a dict."""

    def inputs(args: Args) -> List[str]:
        params = args[0] if args and isinstance(args[0], dict) else {}
        return [path for key in keys for path in _paths(params.get(key))]

    return inputs


def _merge_pages(args: Args) -> List[str]:
    pages = args[0] if args and isinstance(args[0], list) else []
    return list(dict.fromkeys(page["file"] for page in pages if isinstance(page, dict) and isinstance(page.get("file"), str)))


def _montage_clips(args: Args) -> List[str]:
    clips = args[0].get("clips") if args and isinstance(args[0], dict) else None
    return list(dict.fromkeys(str(clip.get("path") or "") for clip in clips or [] if isinstance(clip, dict)))


def _no_files(args: Args) -> List[str]:
    return []


INPUTS: Dict[str, Callable[[Args], List[str]]] = {
    "media_convert.start": _params("paths"),
    "image_editor.start": _params("files"),
    "pdf.merge": _merge_pages,
    "pdf.compress": _first_arg,
    "pdf.split": _first_arg,
    "pdf.pdf_to_images": _first_arg,
    "pdf.images_to_pdf": _first_arg,
    "pdf.extract_text": _first_arg,
    "tts.synthesize": _no_files,
    "video_to_gif.start": _params("path"),
    "gif_editor.start": _params("files", "path"),
    "montage.start": _montage_clips,
    "video_sync.start": _params("videoPath", "audioPath"),
    "transcribe.start": _params("path"),
    "upscale.start": _params("path"),
    "rembg.remove": _params("path"),
    "download.start": _no_files,
    "download.batch": _no_files,
    "instagram.start": _no_files,
    "ocr.images": _params("paths"),
    "ocr.pdf": _params("path"),
}


def call(method: str, *args: Any) -> Dict[str, Any]:
    """The saved form of a bridge call, passed to ``JobManager.submit(replay=...)``."""
    return {"method": method, "args": list(args)}


def _from_converter(args: Args) -> Optional[Dict[str, Any]]:
    old = args[0]
    files = _paths(old.get("files"))
    if not files and old.get("inputDir"):
        fmt = str(old.get("inFormat") or "").lower()
        suffixes = {"jpeg": {".jpeg", ".jpg"}, "tiff": {".tiff", ".tif"}}.get(fmt, {f".{fmt}"})
        files = sorted(str(p) for p in Path(old["inputDir"]).iterdir() if p.suffix.lower() in suffixes)
    return {
        "files": files,
        "outputDir": old["outputDir"],
        "format": str(old["outFormat"]).lower(),
        "mode": "quality",
        "pngMode": "lossless",
        "quality": old.get("quality", 80),
    }


def _from_compressor(args: Args) -> Optional[Dict[str, Any]]:
    old = args[0]
    mode = old.get("mode", "smart")
    return {
        "files": _paths(old.get("files")) or _paths(old.get("path")),
        "outputDir": old.get("outputDir") or str(Path(old["outPath"]).parent),
        "format": old.get("format", "original"),
        "mode": "quality" if mode == "smart" else mode,
        "pngMode": "colors" if mode == "smart" else mode,
        "quality": 95 if mode == "lossless" else old.get("quality", 80),
        **({"targetKb": old["targetKb"]} if old.get("targetKb") else {}),
    }


def _from_image_batch(args: Args) -> Optional[Dict[str, Any]]:
    files, output_dir, operations, out_fmt, quality = [*args, None, None][:5]
    return {
        "files": _paths(files),
        "outputDir": output_dir,
        "operations": {file: ops for file, ops in operations.items() if ops},
        "format": out_fmt or "original",
        "mode": "quality",
        "pngMode": "lossless",
        "quality": quality or 90,
    }


# The converter, the compressor and the image tools were three tools up to 0.19.0.
_RENAMED = {
    "converter.start": _from_converter,
    "compressor.start": _from_compressor,
    "image_editor.start_batch": _from_image_batch,
}


def upgrade(saved: Any) -> Any:
    """A call saved by an earlier version as today's call; None when it cannot be carried over."""
    convert = _RENAMED.get(saved.get("method")) if isinstance(saved, dict) else None
    if convert is None:
        return saved
    try:
        params = convert(saved["args"])
    except (AttributeError, IndexError, KeyError, OSError, TypeError, ValueError):
        return None
    return call("image_editor.start", params) if params and params["files"] else None


def rerun(api: Any, replay: Any) -> str:
    """Start the saved call again on ``api`` (the bridge root); the new job's id.

    A download queue starts as a new, independent one, so the unfinished queue the user saved stays as it is.
    """
    method = replay.get("method") if isinstance(replay, dict) else None
    args = replay.get("args") if isinstance(replay, dict) else None
    inputs = INPUTS.get(method) if isinstance(method, str) else None
    if inputs is None or not isinstance(args, list):
        raise AppError("errors.rerunUnsupported")
    for path in inputs(args):
        if not path or not Path(path).exists():
            raise AppError("errors.rerunMissing", file=Path(path).name or path)
    if method == "download.batch":
        if not args or not isinstance(args[0], dict):
            raise AppError("errors.rerunUnsupported")
        return api.download._rerun_batch(args[0])
    namespace, name = method.split(".", 1)
    return getattr(getattr(api, namespace), name)(*args)
