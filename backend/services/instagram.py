"""Photo downloader: posts, carousels, stories and profiles with a thumbnail per item.

Instagram goes through yt-dlp's post extractor and gallery-dl's feeds, TikTok photo posts and
Facebook stories through the extractors of the video downloader, and any other site gallery-dl
knows (X, Pinterest, Reddit, Imgur, Facebook photos…) through gallery-dl. A link that only holds a
video on a site yt-dlp knows is handed back to the video downloader (``redirect``).
"""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re
import time
from typing import Any, Callable, Dict, Iterator, List, Optional, Set, Tuple

import yt_dlp
from yt_dlp.extractor.instagram import InstagramBaseIE, InstagramIE
from yt_dlp.networking import Request
from yt_dlp.utils import mimetype2ext, sanitize_filename, traverse_obj, url_or_none

from backend.core import thumbs
from backend.core.jobs import JobCancelled, JobContext
from backend.core.paths import unique_path
from backend.services.download import (
    AUTO_FORMAT,
    COOKIE_BROWSERS,
    TIKTOK_DRAMA_HINT,
    UniqueYoutubeDL,
    _base_opts,
    _extract,
    browser_cookies,
    clean_error_message,
    cookie_file_for,
    is_instagram,
    is_tiktok_post,
)
from backend.services.facebook_story import PHOTOS_KEY, FacebookStoryIE

INSTAGRAM_MEDIA_KEY = "instagram_media"
# Fragments of yt-dlp errors for posts that need a logged-in session (age gate, private account).
LOGIN_HINTS = ("--cookies", "available to everyone", "login page", "logged-in")
THUMB_WIDTH = 360
THUMB_WORKERS = 6
CHUNK = 256 * 1024
PROFILE_BATCH = 12  # profile posts shown per update while the feed loads
LISTING_TTL_S = 20 * 60  # media URLs from a check stay valid for a while; downloads reuse them
REFERER = {"Referer": "https://www.instagram.com/"}

STORY_RE = re.compile(r"https?://(?:www\.)?instagram\.com/stories/(?P<user>[^/?#]+)(?:/(?P<id>\d+))?")
PROFILE_RE = re.compile(r"https?://(?:www\.)?instagram\.com/(?P<user>[A-Za-z0-9._]{1,30})/?(?:(?:reels|tagged)/?)?(?:[?#]|$)")
RESERVED_PATHS = {"p", "reel", "reels", "tv", "stories", "explore", "accounts", "direct", "about", "developer", "legal", "web", "api"}
VIDEO_EXTS = {"mp4", "webm", "mov", "m4v", "mkv"}
GALLERY_QUEUE_DEPTH = 1  # a gallery-dl listing may point to posts (a profile); their posts are not followed further


def _largest(candidates: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    return max(candidates, key=lambda c: (c.get("width") or 0) * (c.get("height") or 0), default=None)


def _thumb_candidate(candidates: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    """Smallest image at least ``THUMB_WIDTH`` wide, so the preview does not fetch the full photo."""
    wide = [c for c in candidates if (c.get("width") or 0) >= THUMB_WIDTH]
    return min(wide, key=lambda c: c.get("width") or 0) if wide else _largest(candidates)


def _slide(media: Dict[str, Any]) -> Dict[str, Any]:
    images = traverse_obj(media, ("image_versions2", "candidates", lambda _, v: url_or_none(v["url"])))
    videos = traverse_obj(media, ("video_versions", lambda _, v: url_or_none(v["url"])))
    best = _largest(videos) or _largest(images) or {}
    return {
        "kind": "video" if videos else "image",
        "url": best.get("url"),
        "width": media.get("original_width") or best.get("width"),
        "height": media.get("original_height") or best.get("height"),
        "duration": media.get("video_duration"),
        "thumbnail": (_thumb_candidate(images) or {}).get("url"),
    }


def _slides(ie: InstagramBaseIE, product: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Every slide of a post in order. Video slides also carry yt-dlp ``formats``: the direct
    ``url`` is often a lower resolution than DASH."""
    slides = []
    for media in traverse_obj(product, ("carousel_media", ..., {dict})) or [product]:
        slide = _slide(media)
        if slide["kind"] == "video":
            slide["formats"] = ie._extract_product_media(media)["formats"]
        if slide["url"]:
            slides.append(slide)
    return slides


class InstagramPostIE(InstagramIE):
    """Instagram post that keeps its photos; yt-dlp extracts only the videos and rejects photo posts.

    The result is always a playlist whose ``INSTAGRAM_MEDIA_KEY`` lists every slide in order.
    """

    def _extract_product(self, product_info: Any, video_id: Optional[str] = None, get_comments: bool = True) -> Dict[str, Any]:
        info = super()._extract_product(product_info, video_id, get_comments=False)
        if isinstance(product_info, list):
            product_info = product_info[0]
        return {
            **info,
            "_type": "playlist",
            "entries": info.get("entries") or [],
            "shortcode": video_id or info.get("id"),
            INSTAGRAM_MEDIA_KEY: _slides(self, product_info),
        }


def _feed_extractor(url: str, cookie_file: Optional[str]) -> Any:
    """gallery-dl's Instagram extractor for a stories or ``/<user>/posts/`` link, logged in from ``cookie_file``.

    Instagram serves stories and profile feeds through GraphQL queries that change often; gallery-dl
    keeps up with them, while the REST endpoints yt-dlp uses answer 404/500. Its own pacing between
    requests keeps long profiles under the rate limit.
    """
    from gallery_dl import config as gdl_config
    from gallery_dl.extractor import instagram as gdl_instagram

    if not cookie_file:
        raise RuntimeError("instagram.error.loginRequired")
    gdl_config.clear()
    # A browser name reads that browser's cookies, anything else is a cookies.txt file.
    gdl_config.set(("extractor",), "cookies", [cookie_file] if cookie_file in COOKIE_BROWSERS else cookie_file)
    gdl_config.set(("extractor",), "cookies-update", False)
    for cls in (gdl_instagram.InstagramStoriesExtractor, gdl_instagram.InstagramPostsExtractor):
        pattern = re.compile(cls.pattern) if isinstance(cls.pattern, str) else cls.pattern
        if match := pattern.match(url):
            extractor = cls(match)
            extractor.initialize()
            extractor.login()
            if not extractor._logged_in:
                raise RuntimeError("instagram.error.loginRequired")
            return extractor
    raise RuntimeError("instagram.error.notSupported")


def _gallery_knows(url: str) -> bool:
    """gallery-dl has an extractor for ``url`` (finding one makes no request)."""
    from gallery_dl import extractor as gdl_extractor

    return gdl_extractor.find(url) is not None


def _video_site(url: str) -> bool:
    """yt-dlp has an extractor for ``url`` other than its generic web page one."""
    from yt_dlp.extractor import gen_extractor_classes

    return any(ie.ie_key() != "Generic" and ie.suitable(url) for ie in gen_extractor_classes())


def handles(url: str) -> bool:
    """Whether this tool can list ``url``, without any network request."""
    url = url.strip()
    return is_instagram(url) or is_tiktok_post(url) or FacebookStoryIE.suitable(url) or _gallery_knows(url)


def parse_url(url: str) -> Tuple[str, Dict[str, Optional[str]]]:
    """``(kind, parts)`` for a supported link.

    Instagram: "post", "stories", "highlight" or "profile"; "tiktok" for a TikTok post, "fbstory"
    for Facebook stories, "gallery" for any other site gallery-dl knows, and "video" for a site only
    yt-dlp knows (the video downloader's job).
    """
    url = url.strip()
    if not is_instagram(url):
        if is_tiktok_post(url):
            return "tiktok", {}
        if FacebookStoryIE.suitable(url):
            return "fbstory", {}
        if _gallery_knows(url):
            return "gallery", {}
        if _video_site(url):
            return "video", {}
        raise RuntimeError("instagram.error.siteNotSupported")
    if InstagramPostIE.suitable(url):
        return "post", {}
    story = STORY_RE.match(url)
    if story:
        if story["user"] == "highlights":
            if story["id"]:
                return "highlight", {"id": story["id"]}
        else:
            return "stories", {"user": story["user"], "id": story["id"]}
    profile = PROFILE_RE.match(url)
    if profile and profile["user"].lower() not in RESERVED_PATHS:
        return "profile", {"user": profile["user"]}
    raise RuntimeError("instagram.error.notSupported")


def _stem(*parts: Optional[str]) -> str:
    return sanitize_filename("_".join(filter(None, parts))) or "instagram"


def _extract_post(ydl: yt_dlp.YoutubeDL, url: str) -> Dict[str, Any]:
    ie = InstagramPostIE()
    ydl.add_info_extractor(ie)
    info = ydl.extract_info(url, ie_key=ie.ie_key(), download=False, process=False)
    if not info or not info.get(INSTAGRAM_MEDIA_KEY):
        raise RuntimeError("instagram.error.noMedia")
    return info


def _photo_slides(photos: List[List[str]], referer: str) -> List[Dict[str, Any]]:
    """Image slides from ``PHOTOS_KEY`` lists (the mirror URLs of each image)."""
    slides = []
    for mirrors in photos:
        urls = [u for u in mirrors if url_or_none(u)]
        if urls:
            slides.append({
                "kind": "image",
                "url": urls[0],
                "mirrors": urls,
                "width": None,
                "height": None,
                "duration": None,
                "thumbnail": urls[0],
                "headers": {"Referer": referer},
            })
    return slides


def _list_tiktok(ydl: yt_dlp.YoutubeDL, url: str) -> Dict[str, Any]:
    info = _extract(ydl, url, download=False, process=False) or {}
    if not info.get(PHOTOS_KEY):
        if info.get("_type") != "playlist" and not info.get("formats"):
            raise RuntimeError("instagram.error.noMedia")
        return {"kind": "video", "uploader": "", "subdir": None, "entries": []}
    user = info.get("uploader") or info.get("channel")
    slides = _photo_slides(info[PHOTOS_KEY], "https://www.tiktok.com/")
    base = _stem("tiktok", user, str(info.get("id") or ""))
    entries = [{"stem": f"{base}_{n}" if len(slides) > 1 else base, "slides": [slide]} for n, slide in enumerate(slides, 1)]
    return {"kind": "post", "uploader": user or "", "subdir": None, "entries": entries}


def _list_fbstory(ydl: yt_dlp.YoutubeDL, url: str) -> Dict[str, Any]:
    owner, card_id, cards = FacebookStoryIE(ydl).story_cards(url)
    referer = {"Referer": "https://www.facebook.com/"}
    linked = bool(card_id) and any(c.get("card_id") == card_id for c in cards)
    entries = []
    for card in cards:
        if card.get(PHOTOS_KEY):
            slides = _photo_slides(card[PHOTOS_KEY], "https://www.facebook.com/")
        else:
            formats = card.get("formats") or []
            slides = [{
                "kind": "video",
                "url": formats[-1]["url"],
                "formats": formats,
                "width": None,
                "height": None,
                "duration": card.get("duration"),
                "thumbnail": card.get("thumbnail"),
                "headers": referer,
            }] if formats else []
        if slides:
            entry: Dict[str, Any] = {"stem": _stem("facebook", owner, "story", str(card.get("id") or "")), "slides": slides}
            if linked:
                entry["selected"] = card.get("card_id") == card_id
            entries.append(entry)
    if not entries:
        raise RuntimeError("instagram.error.noStories")
    return {"kind": "stories", "uploader": owner, "subdir": None, "entries": entries}


def _gallery_extractor(url: str, cookie_file: Optional[str]) -> Any:
    from gallery_dl import config as gdl_config
    from gallery_dl import extractor as gdl_extractor

    gdl_config.clear()
    if cookie_file:
        gdl_config.set(("extractor",), "cookies", [cookie_file] if cookie_file in COOKIE_BROWSERS else cookie_file)
        gdl_config.set(("extractor",), "cookies-update", False)
    extractor = gdl_extractor.find(url)
    if extractor is None:
        raise RuntimeError("instagram.error.siteNotSupported")
    extractor.initialize()
    return extractor


def _gallery_files(extractor: Any, depth: int = 0) -> Iterator[Tuple[str, Dict[str, Any], Any]]:
    """``(file URL, metadata, extractor)`` for every file a gallery-dl extractor yields, following queued posts once."""
    from gallery_dl import extractor as gdl_extractor
    from gallery_dl.extractor.message import Message

    for message in extractor:
        if message[0] == Message.Url:
            yield message[1], message[2], extractor
        elif message[0] == Message.Queue and depth < GALLERY_QUEUE_DEPTH:
            child = gdl_extractor.find(message[1])
            if child is not None:
                child.initialize()
                yield from _gallery_files(child, depth + 1)


def _gallery_user(meta: Dict[str, Any]) -> str:
    for key in ("username", "user", "author", "uploader", "owner", "artist"):
        value = meta.get(key)
        if isinstance(value, dict):
            value = value.get("name") or value.get("nick") or value.get("username")
        if isinstance(value, str) and value:
            return value
    return ""


def _gallery_slide(file_url: str, meta: Dict[str, Any], extractor: Any) -> Optional[Dict[str, Any]]:
    headers = {"Referer": f"{extractor.root}/" if extractor.root else file_url}
    agent = extractor.session.headers.get("User-Agent")
    if agent:
        headers["User-Agent"] = agent
    common = {
        "width": meta.get("width"),
        "height": meta.get("height"),
        "duration": meta.get("duration"),
        "headers": headers,
        "session": extractor.session,
    }
    if file_url.startswith("ytdl:"):
        return {**common, "kind": "video", "url": file_url[5:], "ytdl": True, "thumbnail": url_or_none(meta.get("thumbnail"))}
    if not url_or_none(file_url):
        return None
    if str(meta.get("extension") or "").lower() in VIDEO_EXTS:
        return {**common, "kind": "video", "url": file_url, "thumbnail": url_or_none(meta.get("thumbnail"))}
    return {**common, "kind": "image", "url": file_url, "thumbnail": file_url}


def _list_gallery(
    url: str,
    cookie_file: Optional[str],
    on_page: Callable[[List[Dict[str, Any]]], None],
    should_stop: Callable[[], bool],
    wanted: Optional[Set[str]],
) -> Dict[str, Any]:
    """Every file gallery-dl finds behind ``url`` as its own entry, reported page by page like a profile."""
    entries: List[Dict[str, Any]] = []
    batch: List[Dict[str, Any]] = []
    stems: Set[str] = set()
    user = ""
    for file_url, meta, source in _gallery_files(_gallery_extractor(url, cookie_file)):
        slide = _gallery_slide(file_url, meta, source)
        if slide:
            user = user or _gallery_user(meta)
            stem = base = _stem(source.category, str(meta.get("filename") or len(stems) + 1))
            n = 2
            while stem in stems:
                stem, n = f"{base}_{n}", n + 1
            stems.add(stem)
            batch.append({"stem": stem, "slides": [slide]})
            if wanted is not None:
                wanted.discard(stem)
            if len(batch) >= PROFILE_BATCH:
                entries.extend(batch)
                on_page(batch)
                batch = []
        if should_stop() or wanted == set():
            break
    entries.extend(batch)
    on_page(batch)
    if not entries:
        raise RuntimeError("instagram.error.noMedia")
    return {"kind": "gallery", "uploader": user, "subdir": None, "entries": entries}


def _list(
    ydl: yt_dlp.YoutubeDL,
    url: str,
    cookie_file: Optional[str],
    on_page: Callable[[List[Dict[str, Any]]], None],
    should_stop: Callable[[], bool] = lambda: False,
    wanted: Optional[Set[str]] = None,
) -> Dict[str, Any]:
    """Everything a link points to as entries (one file group each): ``{"kind", "uploader", "subdir", "entries"}``.

    A post lists its slides; stories list story items; a profile lists its posts, reported page by
    page, and ends early with what it has once ``should_stop`` returns True or every ``wanted`` stem was seen.
    Each entry's ``stem`` names its files and identifies it across listings.
    """
    kind, parts = parse_url(url)
    if kind == "video":
        return {"kind": "video", "uploader": "", "subdir": None, "entries": []}
    if kind in ("tiktok", "fbstory"):
        listing = _list_tiktok(ydl, url) if kind == "tiktok" else _list_fbstory(ydl, url)
        on_page(listing["entries"])
        return listing
    if kind == "gallery":
        return _list_gallery(url, cookie_file, on_page, should_stop, wanted)
    if kind == "post":
        info = _extract_post(ydl, url)
        user, slides = info.get("channel"), info[INSTAGRAM_MEDIA_KEY]
        base = _stem(user, info.get("shortcode"))
        entries = [
            {"stem": f"{base}_{n}" if len(slides) > 1 else base, "slides": [slide]} for n, slide in enumerate(slides, 1)
        ]
        on_page(entries)
        return {"kind": kind, "uploader": user or "", "subdir": None, "entries": entries}

    parser = InstagramPostIE(ydl)

    if kind in ("stories", "highlight"):
        user = parts.get("user")
        reel_url = (
            f"https://www.instagram.com/stories/highlights/{parts['id']}/"
            if kind == "highlight"
            else f"https://www.instagram.com/stories/{user}/"
        )
        reels = list(_feed_extractor(reel_url, cookie_file).posts())
        user = user or traverse_obj(reels, (0, "user", "username", {str}))
        entries = []
        for item in traverse_obj(reels, (0, "items", ..., {dict})) or []:
            pk = str(item.get("pk") or "")
            if slides := _slides(parser, item):
                entries.append({"stem": _stem(user, "story", pk), "slides": slides, "pk": pk})
        if not entries:
            raise RuntimeError("instagram.error.noStories" if kind == "stories" else "instagram.error.noMedia")
        if parts.get("id") and kind == "stories":
            if not any(e["pk"] == parts["id"] for e in entries):
                raise RuntimeError("instagram.error.storyExpired")
            for e in entries:
                e["selected"] = e["pk"] == parts["id"]
        on_page(entries)
        return {"kind": "stories", "uploader": user or "", "subdir": None, "entries": entries}

    user = parts["user"]
    entries: List[Dict[str, Any]] = []
    batch: List[Dict[str, Any]] = []
    seen = set()
    for media in _feed_extractor(f"https://www.instagram.com/{user}/posts/", cookie_file).posts():
        code = media.get("code")
        if code not in seen:
            seen.add(code)
            if slides := _slides(parser, media):
                stem = _stem(user, code)
                batch.append({"stem": stem, "slides": slides})
                if wanted is not None:
                    wanted.discard(stem)
            if len(batch) >= PROFILE_BATCH:
                entries.extend(batch)
                on_page(batch)
                batch = []
        # Checked after each post so a stop never waits for the next page request.
        if should_stop() or wanted == set():
            break
    entries.extend(batch)
    on_page(batch)
    if not entries:
        raise RuntimeError("instagram.error.noPosts")
    return {"kind": kind, "uploader": user, "subdir": user, "entries": entries}


def _opts(url: str, cookies: Dict[str, Optional[str]]) -> Dict[str, Any]:
    opts = _base_opts(url, cookies)
    opts.pop("sleep_interval_requests", None)
    return opts


def _wrap_errors(ctx: JobContext, url: str, exc: Exception, logged_in: bool = False) -> Exception:
    if isinstance(exc, JobCancelled) or ctx.cancelled:
        return JobCancelled()
    from gallery_dl import exception as gdl_exception

    instagram = is_instagram(url)
    rate_limited = RuntimeError("instagram.error.rateLimited" if instagram else "instagram.error.siteRateLimited")
    login = RuntimeError("instagram.error.loginRequired" if instagram else "instagram.error.siteLoginRequired")
    if isinstance(exc, gdl_exception.HttpError) and exc.status == 429:
        return rate_limited
    if isinstance(exc, gdl_exception.AuthorizationError):
        return login
    if isinstance(exc, gdl_exception.NotFoundError):
        return RuntimeError("instagram.error.noUser" if instagram else "instagram.error.notFound")
    message = clean_error_message(str(exc))
    if TIKTOK_DRAMA_HINT in message:
        return RuntimeError("download.error.tiktokDramaUnavailable" if logged_in else "download.error.tiktokDramaLoginOrApp")
    if "HTTP Error 429" in message:
        return rate_limited
    if any(hint in message for hint in LOGIN_HINTS):
        return login
    return RuntimeError(message)


def _thumbnail(slide: Dict[str, Any]) -> Optional[str]:
    url = slide.get("thumbnail")
    if not url:
        return None
    try:
        import requests

        resp = requests.get(url, headers=slide.get("headers") or REFERER, timeout=10)
        if resp.status_code == 200 and resp.content:
            return thumbs.to_data_url(resp.content, (THUMB_WIDTH, THUMB_WIDTH))
    except Exception:  # noqa: BLE001 - a missing thumbnail is not an error
        pass
    return None


def _item(index: int, entry: Dict[str, Any], thumbnail: Optional[str]) -> Dict[str, Any]:
    slides = entry["slides"]
    first = slides[0]
    return {
        "index": index,
        "key": entry["stem"],
        "kind": "carousel" if len(slides) > 1 else first["kind"],
        "count": len(slides),
        "width": first["width"],
        "height": first["height"],
        "duration": first["duration"],
        "thumbnail": thumbnail,
        "selected": entry.get("selected", True),
    }


_listings: Dict[str, Tuple[float, Dict[str, Any]]] = {}


def _cached_listing(url: str) -> Optional[Dict[str, Any]]:
    now = time.monotonic()
    for key in [k for k, (stamp, _) in _listings.items() if now - stamp >= LISTING_TTL_S]:
        del _listings[key]
    cached = _listings.get(url)
    return cached[1] if cached else None
_stop_requests: Set[str] = set()


def stop_listing(job_id: str) -> None:
    """Finish a running profile check with the posts loaded so far (cancelling discards them)."""
    _stop_requests.add(job_id)


def probe(ctx: JobContext, url: str, cookies: Dict[str, Optional[str]]) -> Dict[str, Any]:
    url = url.strip()
    parse_url(url)
    ctx.progress(None, "instagram.status.probing")
    items: List[Dict[str, Any]] = []

    def on_page(entries: List[Dict[str, Any]]) -> None:
        ctx.check_cancelled()
        with ThreadPoolExecutor(THUMB_WORKERS) as pool:
            previews = list(pool.map(_thumbnail, (e["slides"][0] for e in entries)))
        for entry, preview in zip(entries, previews):
            item = _item(len(items), entry, preview)
            items.append(item)
            ctx.partial(item)
        ctx.progress(None, "instagram.status.listing", {"count": len(items)})

    cookie_file = cookie_file_for(url, cookies) or browser_cookies(cookies)
    try:
        with yt_dlp.YoutubeDL(_opts(url, cookies)) as ydl:
            listing = _list(
                ydl, url, cookie_file, on_page, lambda: ctx.job_id in _stop_requests
            )
    except Exception as exc:
        raise _wrap_errors(ctx, url, exc, logged_in=bool(cookie_file)) from exc
    finally:
        _stop_requests.discard(ctx.job_id)
    if listing["kind"] == "video":
        ctx.progress(100, "instagram.status.probed")
        return {"url": url, "kind": "video", "uploader": "", "items": [], "redirect": "download"}
    _cached_listing(url)
    _listings[url] = (time.monotonic(), listing)
    ctx.progress(100, "instagram.status.probed")
    uploader = listing["uploader"]
    handle = uploader and (is_instagram(url) or is_tiktok_post(url))
    return {"url": url, "kind": listing["kind"], "uploader": uploader, "title": f"@{uploader}" if handle else uploader, "items": items}


class _Streamed:
    """A streamed ``requests`` response read like a yt-dlp one (``headers``, ``read(n)``, context manager)."""

    def __init__(self, response: Any) -> None:
        self._response = response
        self.headers = response.headers

    def read(self, size: int) -> bytes:
        return self._response.raw.read(size, decode_content=True)

    def __enter__(self) -> "_Streamed":
        return self

    def __exit__(self, *exc: Any) -> None:
        self._response.close()


def _open(ydl: yt_dlp.YoutubeDL, slide: Dict[str, Any]) -> Any:
    """The first of the slide's URLs (a photo can have several mirrors) that answers.

    A gallery-dl file goes through that extractor's session, with its cookies and the headers the site expects.
    """
    error: Optional[Exception] = None
    headers = slide.get("headers") or REFERER
    session = slide.get("session")
    for url in slide.get("mirrors") or [slide["url"]]:
        try:
            if session is not None:
                response = session.get(url, headers=headers, stream=True, timeout=30)
                response.raise_for_status()
                return _Streamed(response)
            return ydl.urlopen(Request(url, headers=headers))
        except Exception as exc:  # noqa: BLE001 - the next mirror may work
            error = exc
    raise error or RuntimeError("instagram.error.noMedia")


def _save(ctx: JobContext, ydl: yt_dlp.YoutubeDL, slide: Dict[str, Any], base: Path, on_bytes: Any) -> Path:
    with _open(ydl, slide) as resp:
        default_ext = "mp4" if slide["kind"] == "video" else "jpg"
        ext = mimetype2ext(resp.headers.get("Content-Type")) or default_ext
        path = unique_path(base.with_name(f"{base.name}.{ext}"))
        total = int(resp.headers.get("Content-Length") or 0)
        part = path.with_name(path.name + ".part")
        done = 0
        try:
            with part.open("wb") as fh:
                while chunk := resp.read(CHUNK):
                    ctx.check_cancelled()
                    fh.write(chunk)
                    done += len(chunk)
                    on_bytes(done, total)
            part.replace(path)
        finally:
            part.unlink(missing_ok=True)
    return path


def _save_video(ctx: JobContext, opts: Dict[str, Any], slide: Dict[str, Any], base: Path, on_bytes: Any) -> Path:
    """Best video + audio through yt-dlp, merged to mp4 when Instagram serves them apart."""

    def hook(d: Dict[str, Any]) -> None:
        if ctx.cancelled:
            raise JobCancelled()
        if d.get("status") == "downloading":
            on_bytes(d.get("downloaded_bytes") or 0, d.get("total_bytes") or d.get("total_bytes_estimate") or 0)

    video_opts = {
        **opts,
        "format": AUTO_FORMAT,
        "merge_output_format": "mp4",
        "noprogress": True,
        "outtmpl": f"{base}.%(ext)s",
        "progress_hooks": [hook],
    }
    with UniqueYoutubeDL(video_opts, target_ext="mp4") as ydl:
        if slide.get("ytdl"):
            info = ydl.extract_info(slide["url"], download=True)
        else:
            info = ydl.process_ie_result(
                {"id": base.name, "title": base.name, "formats": slide["formats"], "http_headers": slide.get("headers") or REFERER},
                download=True,
            )
        return Path(info.get("filepath") or ydl.prepare_filename(info))


def download(
    ctx: JobContext,
    url: str,
    outdir: str,
    keys: Optional[List[str]] = None,
    cookies: Optional[Dict[str, Optional[str]]] = None,
) -> Dict[str, Any]:
    """Save the items of a link whose ``key`` (entry stem) was chosen; all of them when ``keys`` is empty.

    Items are matched by key, not position, because a listing fetched again (after the cached one
    expired) may have new posts in front. A profile goes into a sub-folder named after the account.
    When several items are saved, a failed or vanished one is logged and skipped; Instagram's rate
    limit stops the whole job.
    """
    t0 = time.monotonic()
    url = url.strip()
    ctx.describe(url=url)
    ctx.progress(None, "instagram.status.probing")
    files: List[str] = []
    file_keys: List[str] = []
    failed = 0
    size = 0
    cookie_file = cookie_file_for(url, cookies or {}) or browser_cookies(cookies or {})
    try:
        opts = _opts(url, cookies or {})
        with yt_dlp.YoutubeDL(opts) as ydl:
            listing = _cached_listing(url)
            if listing is None:
                listing = _list(
                    ydl,
                    url,
                    cookie_file,
                    lambda entries: ctx.check_cancelled(),
                    wanted=set(keys) if keys else None,
                )
            if listing["kind"] == "video":
                raise RuntimeError("instagram.error.isVideo")
            entries = listing["entries"]
            out = Path(outdir).expanduser()
            if listing["subdir"]:
                out = out / sanitize_filename(listing["subdir"])
            out.mkdir(parents=True, exist_ok=True)
            chosen = [e for e in entries if not keys or e["stem"] in keys]
            if keys:
                found = {e["stem"] for e in chosen}
                for key in keys:
                    if key not in found:
                        failed += 1
                        ctx.log("instagram.log.itemGone", "error", name=key)
                if not chosen:
                    raise RuntimeError("instagram.error.itemsGone")
            started = time.monotonic()
            for position, entry in enumerate(chosen):
                ctx.check_cancelled()
                slides = entry["slides"]
                params = {"current": position + 1, "count": len(chosen)}
                try:
                    for number, slide in enumerate(slides, 1):

                        def on_bytes(done: int, total: int, number: int = number) -> None:
                            fraction = (number - 1 + (done / total if total else 0)) / len(slides)
                            received = size + done
                            elapsed = time.monotonic() - started
                            ctx.progress(
                                (position + fraction) * 100 / len(chosen),
                                "instagram.status.downloading",
                                params,
                                downloaded=received,
                                speed=received / elapsed if received and elapsed > 0 else None,
                            )

                        on_bytes(0, 0)
                        base = out / (entry["stem"] if len(slides) == 1 else f"{entry['stem']}_{number}")
                        if slide.get("formats") or slide.get("ytdl"):
                            path = _save_video(ctx, opts, slide, base, on_bytes)
                        else:
                            path = _save(ctx, ydl, slide, base, on_bytes)
                        files.append(str(path))
                        file_keys.append(entry["stem"])
                        size += path.stat().st_size
                except JobCancelled:
                    raise
                except Exception as exc:
                    error = clean_error_message(str(exc))
                    if len(chosen) == 1 or "HTTP Error 429" in error:
                        raise
                    failed += 1
                    ctx.log("instagram.log.itemFailed", "error", name=entry["stem"], error=error)
    except Exception as exc:
        raise _wrap_errors(ctx, url, exc, logged_in=bool(cookie_file)) from exc
    ctx.progress(100, "instagram.status.done")
    return {
        "files": files,
        "keys": file_keys,
        "failed": failed,
        "size": size,
        "duration": round(time.monotonic() - t0, 1),
        "outdir": str(out),
    }
