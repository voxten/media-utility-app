import subprocess

import fitz
import pytest
from PIL import Image

from backend.core import ffmpeg
from backend.core.errors import AppError, MissingFile
from backend.services import file_thumbnail, pdf
from tests.conftest import served

needs_ffmpeg = pytest.mark.skipif(not ffmpeg.has_binary("ffmpeg"), reason="ffmpeg not installed")


def test_image_is_its_own_picture(tmp_path):
    src = tmp_path / "photo.png"
    Image.new("RGB", (400, 200), "red").save(src)
    thumb = file_thumbnail.thumbnail(str(src))
    assert (thumb["width"], thumb["height"], thumb["format"]) == (400, 200, "PNG")


def test_pdf_shows_its_first_page(tmp_path):
    src = tmp_path / "doc.PDF"
    doc = fitz.open()
    doc.new_page(width=200, height=300)
    doc.save(str(src))
    doc.close()
    thumb = file_thumbnail.thumbnail(str(src))
    assert (thumb["width"], thumb["height"], thumb["format"]) == (200, 300, "PDF")
    assert thumb["dataUrl"].startswith("data:image/jpeg;base64,")
    assert thumb["size"] == src.stat().st_size


@needs_ffmpeg
def test_video_shows_a_frame(tmp_path):
    src = tmp_path / "clip.mp4"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "lavfi", "-i", "testsrc=duration=1:size=320x240:rate=10", "-pix_fmt", "yuv420p", str(src)],
        check=True,
        capture_output=True,
    )
    thumb = file_thumbnail.thumbnail(str(src))
    assert (thumb["width"], thumb["height"], thumb["format"]) == (320, 240, "MP4")
    assert thumb["dataUrl"].startswith("data:image/jpeg;base64,")


@needs_ffmpeg
def test_video_without_a_picture_is_refused(tmp_path):
    src = tmp_path / "sound.mp4"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "lavfi", "-i", "sine=duration=1", "-c:a", "aac", str(src)], check=True, capture_output=True
    )
    with pytest.raises(AppError):
        file_thumbnail.thumbnail(str(src))


def test_missing_file(tmp_path):
    with pytest.raises(MissingFile):
        file_thumbnail.thumbnail(str(tmp_path / "gone.mp4"))


def test_the_full_picture_of_an_animation_is_the_file_itself(tmp_path):
    src = tmp_path / "moving.gif"
    frames = [Image.new("RGB", (40, 30), color) for color in ("red", "blue")]
    frames[0].save(src, save_all=True, append_images=frames[1:], duration=100)
    assert served(file_thumbnail.picture(str(src))["url"]) == src.read_bytes()


def test_the_full_picture_of_a_tiff_is_converted_for_the_window(tmp_path):
    src = tmp_path / "scan.tiff"
    Image.new("RGB", (400, 200), "red").save(src)
    assert file_thumbnail.picture(str(src))["url"].startswith("data:image/jpeg;base64,")


def test_the_full_picture_of_a_pdf_is_its_first_page(tmp_path):
    src = tmp_path / "doc.pdf"
    with fitz.open() as doc:
        doc.new_page(width=200, height=300)
        doc.save(str(src))
    picture = file_thumbnail.picture(str(src))["url"]
    assert picture == pdf.render_page(str(src), 0)


def test_no_picture_of_a_missing_file(tmp_path):
    with pytest.raises(MissingFile):
        file_thumbnail.picture(str(tmp_path / "gone.png"))
