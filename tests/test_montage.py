import subprocess
from pathlib import Path

import pytest

from backend.core import ffmpeg
from backend.core.errors import AppError
from backend.services import montage


def _film(path: Path, color: str, size="320x180", seconds=2, sound=True, rate=10):
    audio = ["-f", "lavfi", "-i", f"sine=frequency=300:duration={seconds}", "-c:a", "aac"] if sound else []
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"color=c={color}:s={size}:d={seconds}:r={rate}",
         *audio, "-c:v", "libx264", "-pix_fmt", "yuv420p", str(path)],
        check=True,
    )
    return str(path)


def _pixel(path, at, x, y, width):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", str(at), "-i", str(path), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        check=True, stdout=subprocess.PIPE,
    ).stdout
    i = (y * width + x) * 3
    return tuple(raw[i:i + 3])


def _run(ctx, tmp_path, clips, **params):
    defaults = {"aspect": "16_9", "format": "mp4", "outPath": str(tmp_path / "out.mp4")}
    result = montage.run(ctx, {"clips": clips, **defaults, **params}, hardware=False)
    return result, ffmpeg.probe_media(result["outPath"], thumbnail=False)


def _is(color, pixel):
    return max(range(3), key=lambda i: pixel[i]) == "rgb".index(color) and max(pixel) > 100


@pytest.fixture
def films(tmp_path):
    return [
        _film(tmp_path / "red.mp4", "red"),
        _film(tmp_path / "tall, 'blue'.mp4", "blue", size="180x320", sound=False, rate=25),
    ]


def test_clips_are_cut_and_joined_in_order(tmp_path, ctx, films):
    red, blue = films
    clips = [{"path": blue, "start": 0.5, "end": 1.5}, {"path": red, "start": 0, "end": 2}, {"path": blue, "start": 0, "end": 0.5}]
    result, info = _run(ctx, tmp_path, clips)
    assert result["clips"] == 3 and result["duration"] == 3.5
    assert (info["width"], info["height"], info["fps"], info["hasAudio"]) == (320, 180, 25, True)
    assert info["duration"] == pytest.approx(3.5, abs=0.1)
    out = result["outPath"]
    assert _is("b", _pixel(out, 0.5, 160, 90, 320)) and max(_pixel(out, 0.5, 10, 90, 320)) < 30
    assert _is("r", _pixel(out, 2, 10, 90, 320))
    assert _is("b", _pixel(out, 3.3, 160, 90, 320))


def test_fill_crops_instead_of_adding_bars(tmp_path, ctx, films):
    result, info = _run(ctx, tmp_path, [{"path": films[0], "start": 0, "end": 1}], aspect="9_16", fill=True, mute=True)
    assert (info["width"], info["height"], info["hasAudio"]) == (180, 320, False)
    assert _is("r", _pixel(result["outPath"], 0.5, 5, 5, 180))


def test_fade_mixes_neighbours_and_shortens_the_film(tmp_path, ctx, films):
    clips = [{"path": path, "start": 0, "end": 2} for path in (*films, films[0])]
    result, info = _run(ctx, tmp_path, clips, fade=True, normalize=True)
    assert result["duration"] == 5.0
    assert info["duration"] == pytest.approx(5.0, abs=0.1)
    red, _, blue = _pixel(result["outPath"], 1.75, 160, 90, 320)
    assert 60 < red < 200 and 60 < blue < 200


def test_fades_never_overlap_in_a_short_clip():
    def clip(length):
        return montage.Clip(Path("a"), 0, length, {})

    assert montage.fades([clip(5), clip(0.4), clip(5)]) == [0.2, 0.2]
    assert montage.film_length([clip(5), clip(0.4), clip(5)], True) == pytest.approx(10.0)


def test_size_follows_the_sharpest_clip():
    def clip(width, height):
        return montage.Clip(Path("a"), 0, 1, {"width": width, "height": height, "fps": 29.97})

    clips = [clip(1280, 720), clip(1080, 1920)]
    assert montage.picture_size(clips, "16_9") == (1920, 1080)
    assert montage.picture_size(clips, "9_16") == (1080, 1920)
    assert montage.picture_size(clips, "1_1") == (1080, 1080)
    assert montage.picture_size([clip(853, 480)], "16_9") == (854, 480)
    assert montage.picture_size([clip(7680, 4320)], "16_9") == (3840, 2160)
    assert montage.frame_rate(clips) == 30


def test_unusable_clips_are_refused(tmp_path, ctx, films):
    with pytest.raises(AppError):
        _run(ctx, tmp_path, [{"path": films[0], "start": 0, "end": 1}] * (montage.MAX_CLIPS + 1))
    sound = tmp_path / "sound.wav"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "sine=duration=1", str(sound)], check=True)
    with pytest.raises(AppError):
        _run(ctx, tmp_path, [{"path": str(sound), "start": 0, "end": 1}])
