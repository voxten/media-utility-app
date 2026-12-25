"""Encoding a picture for saving: by quality, without loss or under a size limit (Pillow)."""

import io
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Optional, Tuple, Union

from PIL import Image

from backend.core import imaging

MODES = ("quality", "lossless", "target")
PNG_MODES = ("lossless", "colors", "target")
# Formats with something to choose about their compression; the others are written one way.
COMPRESSIBLE = {"png", "jpeg", "webp"}
# Formats whose encoder has a quality setting; for the others only scaling can reach a size.
_QUALITY_FORMATS = {"jpeg", "webp"}


@dataclass(frozen=True)
class Encoding:
    """How to write a picture. ``format`` "original" keeps the source's; PNG has a mode of its own,
    so a batch of mixed files does not lose colours in its PNGs because JPEGs are saved at 80%."""

    format: str = "original"
    mode: str = "quality"
    png_mode: str = "lossless"
    quality: int = 80
    target_bytes: int = 0

    @classmethod
    def from_params(cls, params: Dict[str, Any]) -> "Encoding":
        mode = params.get("mode")
        png_mode = params.get("pngMode")
        return cls(
            format=str(params.get("format") or "original").lower(),
            mode=mode if mode in MODES else "quality",
            png_mode=png_mode if png_mode in PNG_MODES else "lossless",
            quality=max(1, min(100, int(params.get("quality") or 80))),
            target_bytes=max(0, int(params.get("targetKb") or 0)) * 1024,
        )

    def format_for(self, src: Union[str, Path]) -> str:
        return imaging.normalize_format(Path(src).suffix if self.format == "original" else self.format)

    def extension_for(self, src: Union[str, Path]) -> str:
        """The source's own spelling (.jpeg, .tif) when its format is kept."""
        if self.format == "original":
            return Path(src).suffix.lstrip(".").lower()
        return imaging.extension(self.format)


def _save(img: Image.Image, fmt: str, mode: str, quality: int) -> bytes:
    """Only the colour profile is carried over; EXIF and other metadata are dropped."""
    work = imaging.prepare_for_format(img, fmt)
    options: Dict[str, Any] = imaging.color_profile(img, fmt)
    if fmt == "webp":
        options.update({"lossless": True} if mode == "lossless" else {"quality": quality}, method=6)
    elif fmt == "jpeg":
        options.update(quality=quality, optimize=True, progressive=True, subsampling="4:2:0" if quality <= 85 else "4:4:4")
    elif fmt == "png":
        options.update(optimize=True, compress_level=9)
        if mode == "colors" and not imaging.has_alpha(work):
            work = work.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    buf = io.BytesIO()
    work.save(buf, imaging.pil_format(fmt), **options)
    return buf.getvalue()


def _fit(img: Image.Image, fmt: str, target_bytes: int) -> Tuple[bytes, bool]:
    """The best encoding within ``target_bytes``: highest quality first, then smaller dimensions.

    Returns ``(data, reached)``; when nothing fits, the smallest encoding produced.
    """
    lossy = "colors" if fmt == "png" else "quality"
    smallest: Optional[bytes] = None

    def attempt(picture: Image.Image, quality: int) -> bytes:
        nonlocal smallest
        data = _save(picture, fmt, lossy, quality)
        if smallest is None or len(data) < len(smallest):
            smallest = data
        return data

    if fmt in _QUALITY_FORMATS:
        best: Optional[bytes] = None
        low, high = 10, 95
        while low <= high:
            mid = (low + high) // 2
            data = attempt(img, mid)
            if len(data) <= target_bytes:
                best = data
                low = mid + 1
            else:
                high = mid - 1
        if best is not None:
            return best, True
    else:
        data = attempt(img, 0)
        if len(data) <= target_bytes:
            return data, True

    scale = 0.85
    while scale >= 0.2:
        scaled = img.resize((max(16, int(img.width * scale)), max(16, int(img.height * scale))), Image.Resampling.LANCZOS)
        data = attempt(scaled, 60)
        if len(data) <= target_bytes:
            return data, True
        scale -= 0.15
    assert smallest is not None
    return smallest, False


def encode(img: Image.Image, fmt: str, encoding: Encoding) -> Tuple[bytes, bool]:
    """``(data, reached)``: the file's bytes and whether a size limit, if set, was met."""
    mode = encoding.png_mode if fmt == "png" else encoding.mode
    if mode == "target" and encoding.target_bytes and fmt in COMPRESSIBLE:
        return _fit(img, fmt, encoding.target_bytes)
    return _save(img, fmt, mode, encoding.quality), True
