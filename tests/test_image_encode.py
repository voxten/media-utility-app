"""Encoding a picture: the format, the kind of compression and a size limit."""

import io

import pytest
from PIL import Image

from backend.services import image_encode
from backend.services.image_encode import Encoding, encode


def _noise(size=(300, 300)):
    return Image.effect_noise(size, 90).convert("RGB")


def _opened(data):
    return Image.open(io.BytesIO(data))


def test_unknown_choices_fall_back_to_safe_ones():
    encoding = Encoding.from_params({"mode": "odd", "pngMode": "smart", "quality": 400, "targetKb": None})
    assert encoding == Encoding("original", "quality", "lossless", 100, 0)


@pytest.mark.parametrize(
    "fmt, source, expected, extension",
    [
        ("original", "scan.TIF", "tiff", "tif"),
        ("original", "photo.jpeg", "jpeg", "jpeg"),
        ("jpeg", "photo.png", "jpeg", "jpg"),
        ("webp", "photo.webp", "webp", "webp"),
    ],
)
def test_output_format_and_extension(fmt, source, expected, extension):
    encoding = Encoding(format=fmt)
    assert encoding.format_for(source) == expected
    assert encoding.extension_for(source) == extension


def test_png_keeps_its_colours_unless_fewer_are_chosen():
    img = _noise((80, 80))
    data, _ = encode(img, "png", Encoding(mode="quality", quality=10))
    with _opened(data) as out:
        assert out.mode == "RGB" and out.tobytes() == img.tobytes()
    data, _ = encode(img, "png", Encoding(png_mode="colors"))
    with _opened(data) as out:
        assert out.mode == "P"


def test_lossless_webp_keeps_every_pixel():
    img = _noise((60, 60))
    data, _ = encode(img, "webp", Encoding(mode="lossless"))
    with _opened(data) as out:
        assert out.convert("RGB").tobytes() == img.tobytes()


@pytest.mark.parametrize("fmt", ["png", "jpeg", "webp", "gif", "tiff", "bmp", "pdf"])
def test_every_format_can_be_written(fmt):
    data, reached = encode(Image.new("RGBA", (20, 20), (255, 0, 0, 90)), fmt, Encoding())
    assert data and reached


def test_quality_changes_the_size():
    img = _noise()
    small, _ = encode(img, "jpeg", Encoding(quality=20))
    large, _ = encode(img, "jpeg", Encoding(quality=95))
    assert len(small) < len(large)


def test_size_limit_is_met():
    data, reached = encode(_noise(), "jpeg", Encoding(mode="target", target_bytes=40 * 1024))
    assert reached and len(data) <= 40 * 1024


def test_size_limit_without_a_quality_setting_tries_each_size_once(monkeypatch):
    sizes = []
    save = image_encode._save

    def counting(*args):
        data = save(*args)
        sizes.append(len(data))
        return data

    monkeypatch.setattr(image_encode, "_save", counting)
    data, reached = encode(_noise(), "png", Encoding(png_mode="target", target_bytes=1024))
    assert reached is False
    assert len(sizes) == 6
    assert len(data) == min(sizes)


def test_size_limit_is_ignored_by_formats_without_compression_settings():
    img = _noise((200, 200))
    data, reached = encode(img, "bmp", Encoding(mode="target", target_bytes=1024))
    assert reached
    with _opened(data) as out:
        assert out.size == (200, 200)
