"""Tests for backend.services.image_editor."""

from pathlib import Path

import pytest
from PIL import Image

from backend.core.errors import AppError, MissingFile
from backend.core.jobs import JobCancelled, JobContext
from backend.services import image_editor
from tests.conftest import served


def _create_test_image(path: Path, size=(200, 100), color=(255, 0, 0), mode="RGB"):
    img = Image.new(mode, size, color)
    img.save(path)
    return path


def test_load_preview(tmp_path: Path):
    src = tmp_path / "test.png"
    _create_test_image(src, size=(300, 200), color=(0, 255, 0))

    meta = image_editor.load_preview(str(src))
    assert meta["width"] == 300
    assert meta["height"] == 200
    assert meta["format"] == "PNG"
    assert meta["dataUrl"].startswith("data:image/")


def test_thumbnail_is_small_and_keeps_alpha(tmp_path: Path):
    opaque = _create_test_image(tmp_path / "big.jpg", size=(2000, 1000))
    meta = image_editor.thumbnail(str(opaque))
    assert (meta["width"], meta["height"]) == (2000, 1000)
    assert meta["format"] == "JPEG"
    assert meta["dataUrl"].startswith("data:image/jpeg")

    transparent = _create_test_image(tmp_path / "alpha.png", size=(600, 600), color=(0, 0, 0, 0), mode="RGBA")
    meta = image_editor.thumbnail(str(transparent))
    assert meta["dataUrl"].startswith("data:image/webp")


@pytest.mark.parametrize(
    "operations, size",
    [
        ({"resize": {"width": 200, "height": 120, "filter": "lanczos"}}, (200, 120)),
        ({"resize": {"percent": 50, "filter": "bicubic"}}, (200, 150)),
        ({"crop": {"x": 50, "y": 50, "width": 150, "height": 100}}, (150, 100)),
        ({"rotate": 90, "flip_h": True}, (300, 400)),
        ({"crop": {"x": 0, "y": 0, "width": 100, "height": 40}, "rotate": 90, "resize": {"percent": 50}}, (20, 50)),
    ],
)
def test_operations(operations, size):
    assert image_editor.apply_operations(Image.new("RGB", (400, 300)), operations).size == size


def test_preview_transform(tmp_path: Path):
    src = tmp_path / "img.png"
    _create_test_image(src, size=(200, 200))

    prev = image_editor.preview_transform(
        str(src),
        {"resize": {"width": 100, "height": 100}, "rotate": 180},
    )
    assert prev["width"] == 100
    assert prev["height"] == 100
    assert prev["dataUrl"].startswith("data:image/")


def _save(ctx, tmp_path, files, **params):
    return image_editor.process(ctx, {"files": [str(f) for f in files], "outputDir": str(tmp_path / "out"), **params})


def test_each_file_gets_its_own_edits(tmp_path, ctx):
    a = _create_test_image(tmp_path / "a.png", size=(200, 100))
    b = _create_test_image(tmp_path / "b.png", size=(200, 100))
    c = _create_test_image(tmp_path / "c.png", size=(200, 100))
    edits = {str(a): {"rotate": 90}, str(b): {"flip_h": True, "resize": {"width": 50, "height": 40}}}
    result = _save(ctx, tmp_path, [a, b, c], operations=edits)
    assert (result["total"], result["processed"], result["failed"]) == (3, 3, 0)
    assert [(r["width"], r["height"]) for r in result["results"]] == [(100, 200), (50, 40), (200, 100)]
    assert result["outPath"] is None
    assert ctx.of("job:progress")[-1]["percent"] == 100


def test_edits_format_and_quality_apply_together(tmp_path, ctx):
    src = tmp_path / "photo.png"
    Image.effect_noise((200, 200), 80).convert("RGB").save(src)
    result = _save(ctx, tmp_path, [src], format="webp", quality=40, operations={str(src): {"resize": {"percent": 50}}})
    assert Path(result["outPath"]).name == "photo.webp"
    with Image.open(result["outPath"]) as out:
        assert out.format == "WEBP" and out.size == (100, 100)
    assert result["outBytes"] == Path(result["outPath"]).stat().st_size


def test_file_name_says_edited_only_when_the_format_stays(tmp_path, ctx):
    src = tmp_path / "scan.tif"
    Image.new("RGB", (40, 30), (10, 20, 30)).save(src)
    assert Path(_save(ctx, tmp_path, [src])["outPath"]).name == "scan_edited.tif"
    assert Path(_save(ctx, tmp_path, [src])["outPath"]).name == "scan_edited (1).tif"
    assert Path(_save(ctx, tmp_path, [src], format="jpeg")["outPath"]).name == "scan.jpg"
    assert Path(_save(ctx, tmp_path, [src], format="jpeg")["outPath"]).name == "scan (1).jpg"


def test_a_file_that_cannot_get_smaller_is_kept_as_it_is(tmp_path, ctx):
    src = tmp_path / "small.jpg"
    Image.effect_noise((200, 200), 80).convert("RGB").save(src, quality=10)
    result = _save(ctx, tmp_path, [src], quality=95)
    assert result["results"][0]["noGain"] is True
    assert Path(result["outPath"]).read_bytes() == src.read_bytes()
    assert [log["message"] for log in ctx.of("job:log")] == ["imageTools.log.noGain"]

    turned = _save(ctx, tmp_path, [src], quality=95, operations={str(src): {"rotate": 90}})
    assert turned["results"][0]["noGain"] is False
    assert turned["outBytes"] > turned["inBytes"]


def test_a_missed_size_limit_is_logged(tmp_path, ctx):
    src = tmp_path / "noise.png"
    Image.effect_noise((300, 300), 90).convert("RGB").save(src)
    _save(ctx, tmp_path, [src], pngMode="target", targetKb=1)
    assert [log["message"] for log in ctx.of("job:log")] == ["imageTools.log.targetMissed"]


def test_a_broken_file_does_not_stop_the_others(tmp_path, ctx):
    good = _create_test_image(tmp_path / "a.png")
    broken = tmp_path / "broken.png"
    broken.write_bytes(b"not an image")
    result = _save(ctx, tmp_path, [broken, tmp_path / "missing.png", good])
    assert (result["processed"], result["failed"]) == (1, 2)
    states = [(p["data"]["index"], p["data"]["status"]) for p in ctx.of("job:partial")]
    assert states[-6:] == [(0, "running"), (0, "error"), (1, "running"), (1, "error"), (2, "running"), (2, "done")]


def test_the_only_file_failing_fails_the_job(tmp_path, ctx):
    with pytest.raises(MissingFile):
        _save(ctx, tmp_path, [tmp_path / "missing.png"])


def test_a_moving_picture_is_not_reduced_to_its_first_frame(tmp_path, ctx):
    src = tmp_path / "anim.gif"
    frames = [Image.new("RGB", (20, 20), color) for color in ("red", "green", "blue")]
    frames[0].save(src, save_all=True, append_images=frames[1:])
    with pytest.raises(AppError) as err:
        _save(ctx, tmp_path, [src])
    assert err.value.key == "errors.animatedImage"
    assert Path(_save(ctx, tmp_path, [src], format="png")["outPath"]).name == "anim.png"


def test_transparency_turns_white_in_jpeg(tmp_path, ctx):
    src = tmp_path / "clear.png"
    Image.new("RGBA", (10, 10), (0, 0, 0, 0)).save(src)
    with Image.open(_save(ctx, tmp_path, [src], format="jpeg")["outPath"]) as out:
        assert out.getpixel((5, 5)) == (255, 255, 255)


def test_the_colour_profile_survives_an_edit_and_a_new_format(tmp_path, ctx):
    from PIL import ImageCms

    icc = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
    src = tmp_path / "photo.png"
    Image.new("RGB", (64, 64), "green").save(src, icc_profile=icc)
    edits = {str(src): {"crop": {"x": 0, "y": 0, "width": 40, "height": 40}, "rotate": 90, "resize": {"percent": 50}}}
    with Image.open(_save(ctx, tmp_path, [src], format="webp", operations=edits)["outPath"]) as out:
        assert out.info.get("icc_profile") == icc


def test_saving_can_be_cancelled(tmp_path):
    files = [_create_test_image(tmp_path / f"img{i}.png") for i in range(3)]
    ctx = JobContext()
    ctx.cancel()
    with pytest.raises(JobCancelled):
        _save(ctx, tmp_path, files)
    assert not any((tmp_path / "out").iterdir())


def test_preview_shows_what_would_be_saved(tmp_path, ctx):
    src = tmp_path / "photo.png"
    Image.effect_noise((200, 100), 80).convert("RGB").save(src)
    params = {"format": "webp", "quality": 50, "operations": {"rotate": 90}}
    preview = image_editor.preview_result(str(src), params)
    saved = _save(ctx, tmp_path, [src], **{**params, "operations": {str(src): params["operations"]}})
    assert preview["outBytes"] == saved["outBytes"]
    assert (preview["width"], preview["height"]) == (100, 200)
    assert served(preview["dataUrl"])[8:12] == b"WEBP"


def test_preview_has_no_picture_for_formats_the_window_cannot_show(tmp_path):
    src = _create_test_image(tmp_path / "a.png")
    preview = image_editor.preview_result(str(src), {"format": "tiff"})
    assert preview["dataUrl"] is None and preview["outBytes"] > 0


def test_folder_images_lists_only_pictures(tmp_path):
    for name in ("b.JPG", "a.png", "c.gif"):
        (tmp_path / name).write_bytes(b"x")
    (tmp_path / "notes.txt").write_bytes(b"x")
    (tmp_path / "sub.png").mkdir()
    assert [Path(p).name for p in image_editor.folder_images(str(tmp_path))] == ["a.png", "b.JPG", "c.gif"]
    with pytest.raises(MissingFile):
        image_editor.folder_images(str(tmp_path / "gone"))


def test_preview_and_save_use_the_exif_orientation(tmp_path: Path):
    src = tmp_path / "phone.jpg"
    exif = Image.Exif()
    exif[0x0112] = 6
    Image.new("RGB", (40, 20)).save(src, exif=exif)
    preview = image_editor.load_preview(str(src))
    assert (preview["width"], preview["height"]) == (20, 40)
    thumb = image_editor.thumbnail(str(src))
    assert (thumb["width"], thumb["height"]) == (20, 40)
    cropped = image_editor.preview_result(str(src), {"operations": {"crop": {"x": 0, "y": 0, "width": 20, "height": 30}}})
    assert (cropped["width"], cropped["height"]) == (20, 30)


def test_image_sizes_reads_the_upright_size_from_the_header(tmp_path):
    exif = Image.Exif()
    exif[0x0112] = 6
    turned = tmp_path / "turned.jpg"
    Image.new("RGB", (40, 30)).save(turned, exif=exif)
    plain = tmp_path / "plain.png"
    Image.new("RGB", (40, 30)).save(plain)
    broken = tmp_path / "broken.jpg"
    broken.write_bytes(b"x")

    assert image_editor.image_sizes([str(turned), str(plain), str(broken), str(tmp_path / "missing.png")]) == [
        {"width": 30, "height": 40},
        {"width": 40, "height": 30},
        None,
        None,
    ]
