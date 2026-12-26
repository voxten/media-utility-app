"""Image editing (Pillow): crop, rotation, flips, size, file format and compression, for one file or many."""

import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from PIL import Image, ImageOps

from backend.core.errors import AppError, MissingFile, describe
from backend.core import imaging, media_server, thumbs
from backend.core.jobs import JobContext
from backend.core.paths import cache_dir, unique_path
from backend.services.image_encode import Encoding, encode

IMAGE_SUFFIXES = frozenset({".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff", ".gif"})
# Formats the window can display.
_SHOWN_FORMATS = {"png", "jpeg", "webp", "gif", "bmp"}

RESAMPLE_FILTERS = {
    "lanczos": Image.Resampling.LANCZOS,
    "bicubic": Image.Resampling.BICUBIC,
    "bilinear": Image.Resampling.BILINEAR,
    "nearest": Image.Resampling.NEAREST,
}

# EXIF orientations that swap width and height.
_SIDEWAYS_ORIENTATIONS = {5, 6, 7, 8}


def load_preview(path: str) -> Dict[str, Any]:
    """Inspects an image file and returns metadata and thumbnail data URL."""
    p = Path(path)
    if not p.is_file():
        raise MissingFile(path)

    with imaging.open_image(p) as img:
        has_alpha = imaging.has_alpha(img)
        w, h = img.width, img.height
        raw_format = imaging.pil_format(img.format or p.suffix)
        # Preview thumbnail
        thumb_data = thumbs.to_data_url(
            img,
            max_size=(1600, 1600),
            fmt="PNG" if has_alpha else "JPEG",
            quality=85,
        )

    return {
        "path": str(p),
        "fileName": p.name,
        "size": p.stat().st_size,
        "width": w,
        "height": h,
        "format": raw_format,
        "hasAlpha": has_alpha,
        "dataUrl": thumb_data,
    }


def image_sizes(paths: List[str]) -> List[Optional[Dict[str, int]]]:
    """Upright pixel size of each image, read from the header only; None for a file that cannot be read."""
    sizes: List[Optional[Dict[str, int]]] = []
    for path in paths:
        try:
            with Image.open(path) as img:
                w, h = img.width, img.height
                if img.getexif().get(0x0112) in _SIDEWAYS_ORIENTATIONS:
                    w, h = h, w
            sizes.append({"width": w, "height": h})
        except (OSError, ValueError, Image.DecompressionBombError):
            sizes.append(None)
    return sizes


def thumbnail(path: str, max_side: int = 256) -> Dict[str, Any]:
    """Small preview for file lists; WebP keeps transparency at a fraction of PNG's size."""
    p = Path(path)
    if not p.is_file():
        raise MissingFile(path)

    with Image.open(p) as img:
        w, h = img.width, img.height
        if img.getexif().get(0x0112) in _SIDEWAYS_ORIENTATIONS:
            w, h = h, w
        fmt = imaging.pil_format(img.format or p.suffix)
        has_alpha = imaging.has_alpha(img)
        # JPEG decoders can scale down while decoding, which skips most of the work for big photos.
        img.draft("RGB", (max_side, max_side))
        upright = ImageOps.exif_transpose(img) or img
        data_url = thumbs.to_data_url(
            upright,
            max_size=(max_side, max_side),
            fmt="WEBP" if has_alpha else "JPEG",
            quality=80,
        )

    return {"width": w, "height": h, "format": fmt, "size": p.stat().st_size, "dataUrl": data_url}


def apply_operations(img: Image.Image, ops: Dict[str, Any]) -> Image.Image:
    """Applies crop, rotate, flip, and resize in the correct order."""
    result = img.copy()

    # 1. Crop (x, y, width, height) in image coordinates
    crop = ops.get("crop")
    if crop and isinstance(crop, dict):
        x = max(0, int(crop.get("x", 0)))
        y = max(0, int(crop.get("y", 0)))
        w = max(1, int(crop.get("width", result.width)))
        h = max(1, int(crop.get("height", result.height)))
        right = min(result.width, x + w)
        bottom = min(result.height, y + h)
        if right > x and bottom > y:
            result = result.crop((x, y, right, bottom))

    # 2. Rotate (clockwise: 90, 180, 270)
    angle = int(ops.get("rotate", 0)) % 360
    if angle == 90:
        result = result.transpose(Image.Transpose.ROTATE_270)
    elif angle == 180:
        result = result.transpose(Image.Transpose.ROTATE_180)
    elif angle == 270:
        result = result.transpose(Image.Transpose.ROTATE_90)
    elif angle != 0:
        result = result.rotate(-angle, expand=True, resample=Image.Resampling.BICUBIC)

    # 3. Flip
    if ops.get("flip_h"):
        result = result.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    if ops.get("flip_v"):
        result = result.transpose(Image.Transpose.FLIP_TOP_BOTTOM)

    # 4. Resize
    resize = ops.get("resize")
    if resize and isinstance(resize, dict):
        filter_name = str(resize.get("filter", "lanczos")).lower()
        resample = RESAMPLE_FILTERS.get(filter_name, Image.Resampling.LANCZOS)

        percent = resize.get("percent")
        if percent is not None and int(percent) > 0:
            target_w = max(1, int(result.width * int(percent) / 100))
            target_h = max(1, int(result.height * int(percent) / 100))
            result = result.resize((target_w, target_h), resample=resample)
        elif "width" in resize and "height" in resize:
            target_w = max(1, int(resize["width"]))
            target_h = max(1, int(resize["height"]))
            result = result.resize((target_w, target_h), resample=resample)

    return result


def preview_transform(path: str, ops: Dict[str, Any]) -> Dict[str, Any]:
    """Applies operations in-memory and returns a data URL preview with dimensions."""
    p = Path(path)
    if not p.is_file():
        raise MissingFile(path)

    with imaging.open_image(p) as img:
        transformed = apply_operations(img, ops)
        has_alpha = imaging.has_alpha(transformed)
        w, h = transformed.width, transformed.height
        thumb_data = thumbs.to_data_url(
            transformed,
            max_size=(1600, 1600),
            fmt="PNG" if has_alpha else "JPEG",
            quality=88,
        )

    return {
        "width": w,
        "height": h,
        "hasAlpha": has_alpha,
        "dataUrl": thumb_data,
    }


def folder_images(folder: str) -> List[str]:
    """Every image directly in ``folder``, by name."""
    try:
        found = [p for p in Path(folder).iterdir() if p.suffix.lower() in IMAGE_SUFFIXES and p.is_file()]
    except OSError as exc:
        raise MissingFile(folder) from exc
    return [str(p) for p in sorted(found, key=lambda p: p.name.lower())]


def _render(src: Path, operations: Dict[str, Any], encoding: Encoding) -> Dict[str, Any]:
    """The finished file of one source, in memory."""
    fmt = encoding.format_for(src)
    same_format = fmt == imaging.normalize_format(src.suffix)
    if same_format and imaging.is_animation(src):
        # Only the first frame would be left of it.
        raise AppError("errors.animatedImage", file=src.name)
    with imaging.open_image(src) as img:
        edited = apply_operations(img, operations) if operations else img
        data, reached = encode(edited, fmt, encoding)
        width, height = edited.width, edited.height

    size = src.stat().st_size
    # In its own format, an unedited picture that did not get smaller is worse than the file itself.
    no_gain = same_format and not operations and len(data) >= size
    if no_gain:
        data = src.read_bytes()
    return {
        "data": data,
        "format": fmt,
        "width": width,
        "height": height,
        "inBytes": size,
        "outBytes": len(data),
        "savedPercent": round(max(0, size - len(data)) / size * 100, 1) if size else 0.0,
        "noGain": no_gain,
        "reached": reached or no_gain,
    }


def preview_result(path: str, params: Dict[str, Any]) -> Dict[str, Any]:
    """The finished file of one image: its size and, for formats the window can show, its picture."""
    src = Path(path)
    if not src.is_file():
        raise MissingFile(path)
    result = _render(src, params.get("operations") or {}, Encoding.from_params(params))
    data, fmt = result.pop("data"), result.pop("format")
    url = None
    if fmt in _SHOWN_FORMATS:
        shown = cache_dir() / f"image_{uuid.uuid4().hex[:10]}.{imaging.extension(fmt)}"
        shown.write_bytes(data)
        url = media_server.slot_url("image_editor.preview", shown)
    return {**result, "dataUrl": url}


def _target(src: Path, out_dir: Path, encoding: Encoding) -> Path:
    """A new file next to earlier results; "_edited" only when the name would be the source's own."""
    ext = encoding.extension_for(src)
    suffix = "_edited" if f".{ext}" == src.suffix.lower() else ""
    return unique_path(out_dir / f"{src.stem}{suffix}.{ext}")


def process(ctx: JobContext, params: Dict[str, Any]) -> Dict[str, Any]:
    """Edit and save every file in ``files``; ``operations`` holds the edits of each file by its path."""
    files = [str(f) for f in params.get("files") or []]
    if not files:
        raise ValueError("No files to process")
    operations: Dict[str, Any] = params.get("operations") or {}
    encoding = Encoding.from_params(params)
    out_dir = Path(params["outputDir"])
    out_dir.mkdir(parents=True, exist_ok=True)

    total = len(files)
    failed = 0
    results: List[Dict[str, Any]] = []

    def report(index: int, status: str, **extra: Any) -> None:
        if total > 1:
            ctx.partial({"index": index, "name": Path(files[index]).name, "status": status, **extra})

    for index in range(total):
        report(index, "pending")
    for index, file in enumerate(files):
        ctx.check_cancelled()
        src = Path(file)
        report(index, "running")
        ctx.progress(index / total * 100, "imageTools.status.processing", {"file": src.name})
        try:
            if not src.is_file():
                raise MissingFile(file)
            result = _render(src, operations.get(file) or {}, encoding)
            dest = _target(src, out_dir, encoding)
            dest.write_bytes(result.pop("data"))
        except Exception as exc:  # noqa: BLE001 - one broken file must not stop the batch
            if total == 1:
                raise
            failed += 1
            ctx.log("imageTools.log.failed", "error", file=src.name, error=describe(exc))
            report(index, "error", error=describe(exc))
            continue
        if result["noGain"]:
            ctx.log("imageTools.log.noGain", "warning", file=src.name)
        elif not result["reached"]:
            ctx.log("imageTools.log.targetMissed", "warning", file=src.name, size=f"{result['outBytes'] // 1024} KB")
        results.append({"file": file, "dest": str(dest), **result})
        report(index, "done")

    ctx.progress(100, "imageTools.status.done")
    in_bytes = sum(r["inBytes"] for r in results)
    out_bytes = sum(r["outBytes"] for r in results)
    return {
        "total": total,
        "processed": len(results),
        "failed": failed,
        "inBytes": in_bytes,
        "outBytes": out_bytes,
        "savedPercent": round((1 - out_bytes / in_bytes) * 100, 1) if in_bytes else 0.0,
        "outputDir": str(out_dir),
        "outPath": results[0]["dest"] if total == 1 else None,
        "files": [r["dest"] for r in results],
        "results": results,
    }
