"""Facebook stories (``facebook.com/stories/<bucket>/<card>/``) for yt-dlp, which has no extractor for them.

The story page of a logged-in session carries the whole bucket (every card of one person) as JSON.
A bucket link lists its cards; each card link is smuggled with its card id and resolves to one video
(DASH and progressive formats) or one photo under ``PHOTOS_KEY``.
"""

import json
import re
import urllib.parse
from typing import Any, Dict, Iterator, List, Optional, Tuple

from yt_dlp.compat import compat_etree_fromstring
from yt_dlp.extractor.common import InfoExtractor
from yt_dlp.utils import ExtractorError, smuggle_url, traverse_obj, unsmuggle_url, url_or_none

# Info key listing the mirror URLs of each image of a photo post (TikTok photo posts use it too).
PHOTOS_KEY = "photo_mirrors"
JSON_SCRIPT_RE = re.compile(r'<script type="application/json"[^>]*>(.*?)</script>', re.S)


def _walk(obj: Any) -> Iterator[Dict[str, Any]]:
    stack = [obj]
    while stack:
        cur = stack.pop()
        if isinstance(cur, dict):
            yield cur
            stack.extend(cur.values())
        elif isinstance(cur, list):
            stack.extend(cur)


def _bucket(webpage: str, bucket_id: str) -> Optional[Dict[str, Any]]:
    """The story bucket whose cards carry their media; the page also lists other people's buckets without media."""
    fallback = None
    for raw in JSON_SCRIPT_RE.findall(webpage):
        if "unified_stories" not in raw:
            continue
        try:
            data = json.loads(raw)
        except ValueError:
            continue
        for obj in _walk(data):
            edges = traverse_obj(obj, ("unified_stories_with_notes", "edges")) or traverse_obj(obj, ("unified_stories", "edges"))
            if not isinstance(edges, list) or not traverse_obj(edges, (..., "node", "attachments", ..., "media")):
                continue
            if str(obj.get("id")) == bucket_id or str(traverse_obj(obj, ("owner", "id"))) == bucket_id:
                return obj
            fallback = fallback or obj
    return fallback


class FacebookStoryIE(InfoExtractor):
    IE_NAME = "facebook:story"
    _VALID_URL = r"https?://(?:[\w-]+\.)?facebook\.com/stories/(?P<bucket>\d+)(?:/(?P<card>[^/?#]+))?"

    def _bucket_nodes(self, url: str) -> Tuple[str, str, List[Dict[str, Any]]]:
        """``(bucket id, owner name, story cards with media)`` read from one story page."""
        bucket_id = self._match_valid_url(url).group("bucket")
        webpage, handle = self._download_webpage_handle(url, bucket_id, headers={"Accept-Language": "en-US,en;q=0.9"})
        if "/login" in handle.url:
            self.raise_login_required("Facebook stories need a logged-in cookie file", method="cookies")
        bucket = _bucket(webpage, bucket_id)
        if not bucket:
            raise ExtractorError("This story is no longer available", expected=True)
        owner = traverse_obj(bucket, ("story_bucket_owner", "name"), ("owner", "name")) or "Facebook"
        nodes = [
            edge["node"]
            for edge in traverse_obj(bucket, ("unified_stories_with_notes", "edges")) or traverse_obj(bucket, ("unified_stories", "edges")) or []
            if traverse_obj(edge, ("node", "attachments", ..., "media"))
        ]
        return bucket_id, owner, nodes

    def story_cards(self, url: str) -> Tuple[str, Optional[str], List[Dict[str, Any]]]:
        """``(owner, card id from the link, card infos)`` for every card of the link's bucket, from one page load.

        A card whose media cannot be read is left out; each info carries ``card_id``.
        """
        _, owner, nodes = self._bucket_nodes(url)
        cards = []
        for index, node in enumerate(nodes, 1):
            try:
                cards.append({**self._card(url, node, owner, index), "card_id": node.get("id")})
            except ExtractorError:
                continue
        return owner, self._match_valid_url(url).group("card"), cards

    def _real_extract(self, url: str) -> Dict[str, Any]:
        url, smuggled = unsmuggle_url(url, {})
        bucket_id, owner, nodes = self._bucket_nodes(url)
        card = smuggled.get("card")
        if card:
            for index, node in enumerate(nodes, 1):
                if node.get("id") == card:
                    return self._card(url, node, owner, index)
            raise ExtractorError("This story is no longer available", expected=True)
        base = f"https://www.facebook.com/stories/{bucket_id}"
        entries = [
            {
                "_type": "url",
                "ie_key": self.ie_key(),
                "url": smuggle_url(f"{base}/{node['id']}/", {"card": node["id"]}),
                "id": node["id"],
                "title": f"{owner} story {index}",
            }
            for index, node in enumerate(nodes, 1)
        ]
        return self.playlist_result(entries, bucket_id, f"{owner} stories")

    def _card(self, url: str, node: Dict[str, Any], owner: str, index: int) -> Dict[str, Any]:
        media = traverse_obj(node, ("attachments", ..., "media"), get_all=False) or {}
        info: Dict[str, Any] = {
            "id": str(media.get("id") or node["id"]),
            "title": f"{owner} story {index}",
            "uploader": owner,
            "timestamp": node.get("creation_time") or media.get("publish_time"),
            "webpage_url": url,
        }
        if media.get("__typename") == "Video":
            info["formats"] = self._formats(media, url)
            info["thumbnail"] = traverse_obj(media, ("preferred_thumbnail", "image", "uri"), ("previewImage", "uri"))
            if not info["formats"]:
                raise ExtractorError("No video formats found in this story")
            return info
        image = url_or_none(
            traverse_obj(media, ("image", "uri"), ("photo_image", "uri"), ("viewer_image", "uri"), get_all=False)
        )
        if not image:
            raise ExtractorError(f"Unsupported story media: {media.get('__typename')}")
        info.update({"thumbnail": image, "formats": [{"url": image, "ext": "jpg", "vcodec": "none", "acodec": "none"}]})
        info[PHOTOS_KEY] = [[image]]
        return info

    def _formats(self, media: Dict[str, Any], url: str) -> List[Dict[str, Any]]:
        formats: List[Dict[str, Any]] = []
        result = traverse_obj(media, ("videoDeliveryResponseFragment", "videoDeliveryResponseResult")) or {}
        for manifest in traverse_obj(result, ("dash_manifests", ..., "manifest_xml", {str})) or []:
            formats.extend(self._parse_mpd_formats(
                compat_etree_fromstring(urllib.parse.unquote_plus(manifest)), mpd_id="dash", mpd_url=url
            ))
        for prog in result.get("progressive_urls") or []:
            prog_url = url_or_none(prog.get("progressive_url"))
            if not prog_url:
                continue
            quality = str(traverse_obj(prog, ("metadata", "quality")) or "sd").lower()
            formats.append({"url": prog_url, "format_id": quality, "ext": "mp4", "quality": 1 if quality == "hd" else 0})
        if not formats and url_or_none(media.get("playable_url")):
            formats.append({"url": media["playable_url"], "format_id": "sd", "ext": "mp4"})
        return formats
