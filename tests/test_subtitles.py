import subprocess

import pytest

from backend.core import ffmpeg
from backend.core.errors import AppError
from backend.services import playback, subtitles
from backend.services.subtitles import Look
from backend.services.transcribe import Cue


def _film(path, size="640x360", codec=("-c:v", "libx264"), sound=True):
    audio = ["-f", "lavfi", "-i", "sine=frequency=300:duration=2", "-c:a", "aac", "-shortest"] if sound else []
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"color=c=0x204060:s={size}:d=2:r=10",
         *audio, *codec, "-pix_fmt", "yuv420p", str(path)],
        check=True,
    )
    return path


def _pixels(path, at):
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", str(at), "-i", str(path), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
        check=True, stdout=subprocess.PIPE,
    )
    return proc.stdout


def _bright_rows(path, at, width):
    data = _pixels(path, at)
    return [y for y in range(len(data) // width) if max(data[y * width:(y + 1) * width]) > 200]


def test_script_escapes_text_and_follows_the_look():
    script = subtitles.to_ass([Cue(1.5, 62.25, "C:\\Nowy {folder}\nDruga")], Look(size=0.05, top=True, plate=False), 1920, 1080)
    assert "PlayResX: 1920\nPlayResY: 1080" in script
    assert "Dialogue: 0,0:00:01.50,0:01:02.25,Default,,0,0,0,,C:\\\u2060Nowy \\{folder\\}\\NDruga" in script
    style = next(line for line in script.splitlines() if line.startswith("Style:")).split(",")
    assert style[2] == "71.8"  # 5 % of 1080 px, as the height of a line
    assert style[15] == "1" and style[18] == "8"


def test_look_keeps_sizes_in_range():
    assert Look.from_dict({"size": 9, "position": "top", "background": False}) == Look(0.15, True, False)
    assert Look.from_dict({}) == Look()


@pytest.mark.parametrize("top", [False, True])
def test_burn_draws_the_lines_when_they_are_spoken(tmp_path, ctx, top):
    folder = tmp_path / "it's, [a]; b"
    folder.mkdir()
    film = _film(folder / "film.mp4")
    result = subtitles.burn(ctx, {
        "path": str(film),
        "outputDir": str(folder),
        "lines": [{"start": 1, "end": 2, "text": "Zażółć gęślą jaźń"}],
        "look": {"size": 0.1, "position": "top" if top else "bottom", "background": True},
    }, hardware=False)
    assert result["outPath"] == str(folder / "film_subtitled.mp4")
    info = ffmpeg.probe_media(result["outPath"], thumbnail=False)
    assert (info["width"], info["height"], info["hasAudio"]) == (640, 360, True)
    assert _bright_rows(result["outPath"], 0.2, 640) == []
    rows = _bright_rows(result["outPath"], 1.5, 640)
    assert rows and (max(rows) < 90 if top else min(rows) > 270)


def test_burn_refuses_sound_and_empty_lines(tmp_path, ctx):
    film = _film(tmp_path / "film.mp4", sound=False)
    with pytest.raises(AppError):
        subtitles.burn(ctx, {"path": str(film), "outputDir": str(tmp_path), "lines": [{"start": 0, "end": 1, "text": " "}]})


def test_paths_in_a_filter_are_escaped_twice(tmp_path):
    from pathlib import PureWindowsPath

    assert subtitles.filter_path(PureWindowsPath("C:/a/b.ass")) == "C\\\\:/a/b.ass"


def test_common_films_play_as_they_are_and_others_in_pieces(tmp_path):
    plain = playback.source(str(_film(tmp_path / "plain.mp4")))
    assert plain["url"].startswith("http://127.0.0.1:")
    old = _film(tmp_path / "old.avi", codec=("-c:v", "mpeg4", "-c:a", "ac3"))
    assert playback.source(str(old)) == {"url": None}
    piece = playback.clip(str(old), 0.5)
    assert piece["startSec"] == 0.5 and piece["url"].startswith("http://127.0.0.1:")


def test_films_shot_upright_report_their_shown_size(tmp_path):
    film = _film(tmp_path / "wide.mp4")
    turned = tmp_path / "turned.mp4"
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-display_rotation", "90", "-i", str(film), "-c", "copy", str(turned)], check=True,
    )
    info = ffmpeg.probe_media(str(turned), thumbnail=False)
    assert (info["width"], info["height"]) == (360, 640)
