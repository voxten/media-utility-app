import pytest

from backend.core.jobs import JobContext
from backend.services import download, instagram


def _image(width, url="https://cdn.example/img.jpg"):
    return {"url": f"{url}?w={width}", "width": width, "height": width}


def test_slide_prefers_largest_video_and_small_thumbnail():
    slide = instagram._slide({
        "original_width": 1080,
        "original_height": 1350,
        "video_duration": 12.5,
        "video_versions": [{"url": "https://cdn.example/v1.mp4"}, {"url": "https://cdn.example/v2.mp4"}],
        "image_versions2": {"candidates": [_image(1080), _image(640), _image(480), _image(150)]},
    })
    assert slide == {
        "kind": "video",
        "url": "https://cdn.example/v1.mp4",
        "width": 1080,
        "height": 1350,
        "duration": 12.5,
        "thumbnail": "https://cdn.example/img.jpg?w=480",
    }


def test_slide_photo_uses_largest_candidate():
    slide = instagram._slide({"image_versions2": {"candidates": [_image(320), _image(1440), _image(640)]}})
    assert slide["kind"] == "image"
    assert slide["url"].endswith("w=1440")
    assert slide["thumbnail"].endswith("w=640")


def test_carousel_keeps_photos_and_videos_in_order():
    ie = instagram.InstagramPostIE()
    product = {
        "pk": "1",
        "user": {"username": "someone"},
        "carousel_media": [
            {"image_versions2": {"candidates": [_image(1080)]}},
            {"video_versions": [{"url": "https://cdn.example/v.mp4"}], "image_versions2": {"candidates": [_image(1080)]}},
            {"image_versions2": {"candidates": []}},
        ],
    }
    info = ie._extract_product(product, video_id="ABC123")
    assert info["_type"] == "playlist"
    assert info["shortcode"] == "ABC123"
    assert [s["kind"] for s in info[instagram.INSTAGRAM_MEDIA_KEY]] == ["image", "video"]


def test_single_photo_post_is_not_rejected():
    ie = instagram.InstagramPostIE()
    info = ie._extract_product({"pk": "1", "user": {"username": "u"}, "image_versions2": {"candidates": [_image(1080)]}}, "X1")
    assert info["_type"] == "playlist"
    assert len(info[instagram.INSTAGRAM_MEDIA_KEY]) == 1


def test_stem_skips_missing_parts():
    assert instagram._stem("some.user", "ABC") == "some.user_ABC"
    assert instagram._stem(None, "story", "123") == "story_123"
    assert instagram._stem(None, None) == "instagram"


@pytest.mark.parametrize(
    ("url", "kind", "parts"),
    [
        ("https://www.instagram.com/missmiafit/p/DfIJt1ejOpq/", "post", {}),
        ("https://www.instagram.com/p/DfIJt1ejOpq/?img_index=2", "post", {}),
        ("https://www.instagram.com/reel/Chunk8-jurw/", "post", {}),
        ("https://www.instagram.com/stories/gradek_justyna/4023129286629737444/", "stories", {"user": "gradek_justyna", "id": "4023129286629737444"}),
        ("https://www.instagram.com/stories/gradek_justyna/", "stories", {"user": "gradek_justyna", "id": None}),
        ("https://www.instagram.com/stories/highlights/18090946048123978/", "highlight", {"id": "18090946048123978"}),
        ("https://www.instagram.com/gradek_justyna/", "profile", {"user": "gradek_justyna"}),
        ("https://www.instagram.com/gradek_justyna?igsh=abc", "profile", {"user": "gradek_justyna"}),
        ("https://www.instagram.com/gradek_justyna/reels/", "profile", {"user": "gradek_justyna"}),
    ],
)
def test_parse_url(url, kind, parts):
    assert instagram.parse_url(url) == (kind, parts)


@pytest.mark.parametrize(
    "url",
    [
        "https://www.instagram.com/explore/",
        "https://www.instagram.com/stories/highlights/",
        "https://www.instagram.com/accounts/login/",
    ],
)
def test_parse_url_rejects_other_instagram_links(url):
    with pytest.raises(RuntimeError, match="instagram.error.notSupported"):
        instagram.parse_url(url)


@pytest.mark.parametrize(
    ("url", "kind"),
    [
        ("https://www.tiktok.com/@user/photo/7300000000000000000", "tiktok"),
        ("https://www.facebook.com/stories/100012345678/UzpfSVNDOjE/", "fbstory"),
        ("https://www.pinterest.com/pin/123456789/", "gallery"),
        ("https://imgur.com/a/abcde", "gallery"),
        ("https://www.youtube.com/watch?v=x", "video"),
    ],
)
def test_parse_url_other_sites(url, kind):
    assert instagram.parse_url(url)[0] == kind


def test_parse_url_rejects_unknown_sites():
    with pytest.raises(RuntimeError, match="instagram.error.siteNotSupported"):
        instagram.parse_url("https://example.com/some/page")


def test_handles_photo_sites_but_not_video_only_sites():
    assert instagram.handles("https://www.pinterest.com/pin/123456789/")
    assert instagram.handles("https://www.instagram.com/p/ABC123/")
    assert not instagram.handles("https://www.youtube.com/watch?v=x")


def test_photo_slides_keep_mirrors_and_referer():
    [slide] = instagram._photo_slides([["not a url", "https://a.example/1.jpg", "https://b.example/1.jpg"]], "https://www.tiktok.com/")
    assert slide["url"] == "https://a.example/1.jpg"
    assert slide["mirrors"] == ["https://a.example/1.jpg", "https://b.example/1.jpg"]
    assert slide["headers"] == {"Referer": "https://www.tiktok.com/"}


class _FakeExtractor:
    category = "pinterest"
    root = "https://www.pinterest.com"

    class session:  # noqa: N801 - stands in for a requests session
        headers = {"User-Agent": "UA"}


def test_gallery_slide_kinds():
    ex = _FakeExtractor()
    image = instagram._gallery_slide("https://i.example/a.jpg", {"extension": "jpg", "width": 800}, ex)
    video = instagram._gallery_slide("https://v.example/a.mp4", {"extension": "mp4"}, ex)
    ytdl = instagram._gallery_slide("ytdl:https://v.example/watch", {}, ex)
    assert (image["kind"], image["thumbnail"], image["width"]) == ("image", "https://i.example/a.jpg", 800)
    assert image["headers"] == {"Referer": "https://www.pinterest.com/", "User-Agent": "UA"}
    assert (video["kind"], video["thumbnail"]) == ("video", None)
    assert (ytdl["kind"], ytdl["url"], ytdl["ytdl"]) == ("video", "https://v.example/watch", True)
    assert instagram._gallery_slide("text:hello", {}, ex) is None


def test_gallery_user_reads_nested_author():
    assert instagram._gallery_user({"author": {"name": "Ann"}}) == "Ann"
    assert instagram._gallery_user({"username": "bob"}) == "bob"
    assert instagram._gallery_user({}) == ""


def test_item_marks_carousels():
    entry = {"stem": "u_A", "slides": [instagram._slide({"image_versions2": {"candidates": [_image(1080)]}})] * 3}
    item = instagram._item(4, entry, None)
    assert (item["index"], item["kind"], item["count"], item["selected"]) == (4, "carousel", 3, True)


def test_stories_and_profiles_need_cookies():
    with pytest.raises(RuntimeError, match="instagram.error.loginRequired"):
        instagram._feed_extractor("https://www.instagram.com/stories/someone/", None)


def test_login_errors_map_to_cookie_hint():
    err = instagram._wrap_errors(
        JobContext(), "https://www.instagram.com/p/A/", RuntimeError("ERROR: [Instagram] X: This content isn't available to everyone")
    )
    assert str(err) == "instagram.error.loginRequired"
    other = instagram._wrap_errors(JobContext(), "https://x.com/u/status/1", RuntimeError("requires logged-in cookies"))
    assert str(other) == "instagram.error.siteLoginRequired"


def test_rate_limit_is_reported():
    err = instagram._wrap_errors(
        JobContext(), "https://www.instagram.com/p/A/", RuntimeError("x: Unable to download JSON metadata: HTTP Error 429: Too Many Requests")
    )
    assert str(err) == "instagram.error.rateLimited"
    other = instagram._wrap_errors(JobContext(), "https://imgur.com/a/x", RuntimeError("HTTP Error 429: Too Many Requests"))
    assert str(other) == "instagram.error.siteRateLimited"


def test_instagram_cookie_file_is_used(tmp_path):
    cookie = tmp_path / "ig.txt"
    cookie.write_text("# Netscape HTTP Cookie File\n")
    assert download.cookie_file_for("https://www.instagram.com/p/X/", {"instagram": str(cookie)}) == str(cookie)


class _FakeFeed:
    def __init__(self, total):
        self.total = total
        self.fetched = 0

    def posts(self):
        for n in range(self.total):
            self.fetched += 1
            yield {"code": f"C{n}", "image_versions2": {"candidates": [_image(1080)]}}


def test_stopping_a_profile_keeps_loaded_posts(monkeypatch):
    feed = _FakeFeed(30)
    monkeypatch.setattr(instagram, "_feed_extractor", lambda url, cookie_file: feed)
    monkeypatch.setattr(instagram, "_thumbnail", lambda url: None)
    ctx = JobContext("probe-1")
    partials = []
    monkeypatch.setattr(ctx, "partial", partials.append)
    original = instagram._slides

    def slides_then_stop(parser, media):
        if media["code"] == "C4":
            instagram.stop_listing(ctx.job_id)
        return original(parser, media)

    monkeypatch.setattr(instagram, "_slides", slides_then_stop)
    url = "https://www.instagram.com/someone/"
    result = instagram.probe(ctx, url, {})

    assert [it["index"] for it in result["items"]] == [0, 1, 2, 3, 4]
    assert len(partials) == 5
    assert feed.fetched == 5
    assert len(instagram._listings[url][1]["entries"]) == 5
    assert ctx.job_id not in instagram._stop_requests


@pytest.mark.parametrize(
    "url",
    [
        "https://vm.tiktok.com/ZN8xcLXxq/",
        "https://vt.tiktok.com/ZSe4FqkKd",
        "https://www.tiktok.com/t/ZTRC5xgJp",
    ],
)
def test_parse_url_routes_short_tiktok_links_to_tiktok(url):
    assert instagram.handles(url)
    assert instagram.parse_url(url) == ("tiktok", {})


def test_list_tiktok_cases(monkeypatch):
    monkeypatch.setattr(
        instagram,
        "_extract",
        lambda ydl, url, **kwargs: {
            "id": "1",
            "uploader": "u",
            download.PHOTOS_KEY: [["https://cdn.example/1.jpg"]],
        },
    )
    photos = instagram._list_tiktok(object(), "https://vm.tiktok.com/ZN8xcLXxq/")
    assert photos["kind"] == "post" and photos["uploader"] == "u" and len(photos["entries"]) == 1

    monkeypatch.setattr(
        instagram,
        "_extract",
        lambda ydl, url, **kwargs: {"id": "2", "formats": [{"url": "https://cdn.example/v.mp4"}]},
    )
    video = instagram._list_tiktok(object(), "https://vm.tiktok.com/ZN8xcLXxq/")
    assert video == {"kind": "video", "uploader": "", "subdir": None, "entries": []}

    monkeypatch.setattr(instagram, "_extract", lambda ydl, url, **kwargs: {"id": "3", "formats": []})
    with pytest.raises(RuntimeError, match="instagram.error.noMedia"):
        instagram._list_tiktok(object(), "https://vm.tiktok.com/ZN8xcLXxq/")


def test_wrap_errors_maps_tiktok_drama():
    exc = RuntimeError(f"ERROR: [TikTokPost] 1: {download.TIKTOK_DRAMA_HINT}: no playable web video stream")
    url = "https://vm.tiktok.com/ZN8xcLXxq/"
    assert str(instagram._wrap_errors(JobContext(), url, exc)) == "download.error.tiktokDramaLoginOrApp"
    assert str(instagram._wrap_errors(JobContext(), url, exc, logged_in=True)) == "download.error.tiktokDramaUnavailable"
