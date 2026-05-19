"""Çoklu RSS kaynaklı ekonomi / piyasa haber akışı."""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from html import unescape
from typing import Any

import httpx

RSS_FEEDS: tuple[tuple[str, str], ...] = (
    ("TRT Haber", "https://www.trthaber.com/ekonomi_articles.rss"),
    ("Hürriyet", "https://www.hurriyet.com.tr/rss/ekonomi"),
    ("BBC Türkçe", "https://feeds.bbci.co.uk/turkce/rss.xml"),
    ("Anadolu Ajansı", "https://www.aa.com.tr/tr/rss/default?cat=economy"),
)

_HTML_TAG = re.compile(r"<[^>]+>")
_WS = re.compile(r"\s+")

MARKET_KEYWORDS: tuple[str, ...] = (
    "borsa",
    "bist",
    "bist 100",
    "hisse",
    "pay piyasasi",
    "piyasa",
    "endeks",
    "yatirim",
    "yatirimci",
    "portfoy",
    "halka arz",
    "kap",
    "spk",
    "finans",
    "finansal",
    "ekonomi",
    "ekonomik",
    "enflasyon",
    "faiz",
    "merkez bankasi",
    "tcmb",
    "para politikasi",
    "kur",
    "dolar",
    "euro",
    "altin",
    "petrol",
    "emtia",
    "tahvil",
    "bono",
    "fon",
    "kredi",
    "banka",
    "bankacilik",
    "sirket",
    "sanayi",
    "ihracat",
    "ithalat",
    "buyume",
    "issizlik",
    "butce",
    "vergi",
    "zam",
    "enerji",
    "dogalgaz",
    "otomotiv",
    "savunma",
    "havacilik",
    "teknoloji",
    "kripto",
    "bitcoin",
    "ethereum",
    "resesyon",
    "fed",
    "avrupa merkez bankasi",
    "ecb",
    "jeopolitik",
    "yaptirim",
    "secim",
    "kabine",
    "bakan simsek",
    "mehmet simsek",
)

BLOCKED_KEYWORDS: tuple[str, ...] = (
    "sex",
    "seks",
    "porno",
    "porn",
    "erotik",
    "escort",
    "cinsel",
    "cinsellik",
    "nude",
    "onlyfans",
    "xxx",
)

_TR_TRANSLATION = str.maketrans(
    {
        "ç": "c",
        "ğ": "g",
        "ı": "i",
        "İ": "i",
        "ö": "o",
        "ş": "s",
        "ü": "u",
        "Ç": "c",
        "Ğ": "g",
        "I": "i",
        "Ö": "o",
        "Ş": "s",
        "Ü": "u",
    }
)
_WORD_BOUNDARY = r"(?<![a-z0-9]){}(?![a-z0-9])"


def _strip_html(text: str) -> str:
    t = unescape(text or "")
    t = _HTML_TAG.sub(" ", t)
    t = _WS.sub(" ", t).strip()
    return t


def _normalize_for_filter(text: str) -> str:
    return _WS.sub(" ", (text or "").translate(_TR_TRANSLATION).lower()).strip()


def _contains_term(text: str, term: str) -> bool:
    normalized_term = _normalize_for_filter(term)
    if len(normalized_term) <= 3 or " " not in normalized_term:
        return re.search(_WORD_BOUNDARY.format(re.escape(normalized_term)), text) is not None
    return normalized_term in text


def _is_market_relevant(item: dict[str, Any]) -> bool:
    haystack = _normalize_for_filter(
        " ".join(
            [
                str(item.get("title") or ""),
                str(item.get("description") or ""),
                str(item.get("source") or ""),
            ]
        )
    )
    if any(_contains_term(haystack, blocked) for blocked in BLOCKED_KEYWORDS):
        return False
    return any(_contains_term(haystack, keyword) for keyword in MARKET_KEYWORDS)


def _parse_rss_items(xml_bytes: bytes, source: str, per_feed: int) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    try:
        root = ET.fromstring(xml_bytes.decode("utf-8", errors="replace"))
    except ET.ParseError:
        return out
    for item in root.findall(".//item")[:per_feed]:
        title_el = item.find("title")
        link_el = item.find("link")
        pub_el = item.find("pubDate")
        desc_el = item.find("description")
        title = _strip_html(title_el.text or "") if title_el is not None and title_el.text else ""
        link = (link_el.text or "").strip() if link_el is not None and link_el.text else ""
        pub = (pub_el.text or "").strip() if pub_el is not None and pub_el.text else ""
        raw_desc = desc_el.text if desc_el is not None and desc_el.text else ""
        desc = _strip_html(raw_desc)[:320]
        if not title:
            continue
        out.append(
            {
                "title": title,
                "link": link,
                "pubDate": pub,
                "description": desc,
                "source": source,
            }
        )
    return out


def get_aggregated_market_news(limit: int = 36) -> list[dict[str, Any]]:
    per_feed = max(8, min(14, limit // max(1, len(RSS_FEEDS))))
    merged: list[dict[str, Any]] = []
    with httpx.Client(timeout=14.0, headers={"User-Agent": "BorsaArena/1.0 (+https://localhost)"}) as client:
        for source, url in RSS_FEEDS:
            try:
                resp = client.get(url)
                resp.raise_for_status()
                merged.extend(_parse_rss_items(resp.content, source, per_feed))
            except Exception as exc:
                print(f"Haber RSS hatası ({source}): {exc}")

    def sort_key(item: dict[str, Any]) -> float:
        from email.utils import parsedate_to_datetime

        raw = item.get("pubDate") or ""
        try:
            dt = parsedate_to_datetime(raw)
            return dt.timestamp()
        except (TypeError, ValueError, OverflowError):
            return 0.0

    merged.sort(key=sort_key, reverse=True)
    seen: set[str] = set()
    unique: list[dict[str, Any]] = []
    for row in merged:
        if not _is_market_relevant(row):
            continue
        key = (row.get("title") or "")[:120]
        if key in seen:
            continue
        seen.add(key)
        unique.append(row)
        if len(unique) >= limit:
            break
    return unique
