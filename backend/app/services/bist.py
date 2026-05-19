"""BIST fiyat servisi — İş Yatırım toplu endpoint + tam sembol evreni (canlı veya tutarlı demo)."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

import httpx

APP_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = Path(__file__).resolve().parents[2]

SYMBOL_CANDIDATE_FILES = [
    APP_DIR / "data" / "bist_symbols.txt",
    REPO_ROOT / "data" / "bist_symbols.txt",
]

ISYATIRIM_URL = (
    "https://www.isyatirim.com.tr/_layouts/15/IsYatirim.Website/Common/Data.aspx/TumHisseSenetleri"
)

# Öne çıkan / AI bağlamı için sıralı BIST30 benzeri büyük likidite (sembol dosyada yoksa yine eklenir)
BIST30_LIKE: tuple[str, ...] = (
    "THYAO",
    "AKBNK",
    "GARAN",
    "ISCTR",
    "YKBNK",
    "BIMAS",
    "ASELS",
    "TUPRS",
    "EREGL",
    "KCHOL",
    "SAHOL",
    "TCELL",
    "TTKOM",
    "PETKM",
    "SASA",
    "FROTO",
    "TOASO",
    "ASTOR",
    "ENKAI",
    "SISE",
    "KOZAL",
    "PGSUS",
    "MGROS",
    "HALKB",
    "VAKBN",
    "ARCLK",
    "EKGYO",
    "ULKER",
    "AEFES",
    "TAVHL",
    "KRDMD",
)

SECTOR_HINTS: dict[str, str] = {
    "THYAO": "Ulaştırma",
    "AKBNK": "Bankacılık",
    "GARAN": "Bankacılık",
    "ISCTR": "Bankacılık",
    "YKBNK": "Bankacılık",
    "VAKBN": "Bankacılık",
    "HALKB": "Bankacılık",
    "BIMAS": "Perakende",
    "MGROS": "Perakende",
    "ASELS": "Savunma",
    "TUPRS": "Enerji",
    "PETKM": "Petrokimya",
    "EREGL": "Çelik",
    "KCHOL": "Holding",
    "SAHOL": "Holding",
    "TCELL": "Telekom",
    "TTKOM": "Telekom",
    "FROTO": "Otomotiv",
    "TOASO": "Otomotiv",
    "ENKAI": "Enerji",
    "SISE": "Cam",
    "AEFES": "Gıda",
    "PGSUS": "Ulaştırma",
    "ASTOR": "Otomotiv",
    "SASA": "Tekstil",
    "KOZAL": "Madencilik",
    "ARCLK": "Otomotiv",
    "EKGYO": "GYO",
    "KRDMD": "Madencilik",
}

def load_names() -> dict[str, str]:
    path = REPO_ROOT / "data" / "bist_names.json"
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}

NAME_HINTS = load_names()


def symbols_file_path() -> Path | None:
    for path in SYMBOL_CANDIDATE_FILES:
        if path.exists():
            return path
    return None


def load_symbols() -> list[str]:
    path = symbols_file_path()
    if path is None:
        return []
    raw = path.read_text(encoding="utf-8")
    lines = [line.strip().upper() for line in raw.splitlines() if line.strip()]
    # Tekilleştir, sırayı koru
    seen: set[str] = set()
    out: list[str] = []
    for sym in lines:
        if sym not in seen:
            seen.add(sym)
            out.append(sym)
    return out


def _fetch_isyatirim_json() -> list[dict[str, Any]]:
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "application/json, text/javascript, */*; q=0.01",
        "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
        "Connection": "keep-alive"
    }
    with httpx.Client(timeout=5.0, headers=headers, verify=False) as client:
        resp = client.get(ISYATIRIM_URL)
        resp.raise_for_status()
        data = resp.json()
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        inner = data.get("data")
        if isinstance(inner, list):
            return inner
    return []


def _as_float(value: Any, default: float = 0.0) -> float:
    try:
        if value is None:
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def _format_volume_tl(volume: float) -> str:
    if volume <= 0:
        return "—"
    if volume >= 1_000_000_000:
        return f"{volume / 1_000_000_000:.2f} MR ₺"
    if volume >= 1_000_000:
        return f"{volume / 1_000_000:.1f} Mn ₺"
    if volume >= 1_000:
        return f"{volume / 1_000:.0f} B ₺"
    return f"{volume:.0f} ₺"


def _parse_live_rows(rows: list[dict[str, Any]], allowed: set[str] | None) -> dict[str, dict[str, Any]]:
    prices: dict[str, dict[str, Any]] = {}
    for item in rows:
        sym = item.get("symbol") or item.get("kod")
        if not sym or not isinstance(sym, str):
            continue
        sym = sym.strip().upper()
        if allowed is not None and sym not in allowed:
            continue
        price = _as_float(item.get("last") or item.get("kapanis"), 0.0)
        prev_close = _as_float(item.get("dayClose"), price or 1.0)
        change_pct = 0.0
        if prev_close > 0:
            change_pct = ((price - prev_close) / prev_close) * 100
        volume_tl = _as_float(item.get("volume") or item.get("hacim") or item.get("turnover"))
        high = _as_float(item.get("high"))
        low = _as_float(item.get("low"))
        open_ = _as_float(item.get("open"))
        bid = _as_float(item.get("bid"))
        ask = _as_float(item.get("ask"))
        upd = item.get("updateDate") or item.get("update_date") or ""
        prices[sym] = {
            "price": price,
            "change_pct": round(change_pct, 2),
            "name": NAME_HINTS.get(sym, sym),
            "volume_tl": volume_tl,
            "volume_label": _format_volume_tl(volume_tl),
            "high": high,
            "low": low,
            "open": open_,
            "bid": bid,
            "ask": ask,
            "prev_close": prev_close,
            "update_time": str(upd) if upd else "",
        }
    return prices


def _demo_quote(sym: str) -> tuple[float, float]:
    """API kapalıyken bile tüm evren için stabil (oturumlar arası tutarlı) fiyat üret."""
    h = int(hashlib.sha256(sym.encode("utf-8")).hexdigest()[:12], 16)
    price = 4.5 + (h % 9500) / 25.0
    chg = ((h // 7) % 700 - 350) / 100.0
    return round(price, 2), round(chg, 2)


def _sector_for(sym: str) -> str:
    return SECTOR_HINTS.get(sym, "Çeşitli")


def fetch_live_prices(symbols_filter: set[str] | None) -> dict[str, dict[str, Any]]:
    """İş Yatırım canlı verisi. Hata durumunda boş sözlük."""
    try:
        rows = _fetch_isyatirim_json()
        return _parse_live_rows(rows, symbols_filter)
    except Exception as e:
        print(f"IsYatirim API hatası: {e}")
        return {}


def get_all_bist_prices() -> dict[str, dict[str, Any]]:
    """İş Yatırım’dan gelen tüm canlı kotasyonlar (filtresiz)."""
    return fetch_live_prices(None)


def _build_symbol_universe(file_syms: list[str], live_keys: set[str]) -> list[str]:
    """
    İş Yatırım’ın döndürdüğü tüm canlı sembolleri kapsa (~683),
    ardından dosyada olup API’de olmayanları (demo ile) sıraya ekle.
    """
    ordered: list[str] = []
    seen: set[str] = set()
    for raw in file_syms:
        s = raw.strip().upper()
        if not s or s not in live_keys or s in seen:
            continue
        ordered.append(s)
        seen.add(s)
    for s in sorted(live_keys):
        if s not in seen:
            ordered.append(s)
            seen.add(s)
    for raw in file_syms:
        s = raw.strip().upper()
        if not s or s in seen:
            continue
        ordered.append(s)
        seen.add(s)
    if not ordered:
        for s in BIST30_LIKE:
            if s not in seen:
                ordered.append(s)
                seen.add(s)
    return ordered


def bootstrap_market_rows() -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    """
    Tam piyasa sözlüğü: canlı fiyat + eksikler için demo tamamlama.
    API’de olup sembol dosyasında olmayan hisseler de dahil edilir (tam evren).
    """
    file_syms = load_symbols()
    live = fetch_live_prices(None)
    live_keys = {k for k, v in live.items() if v.get("price", 0) > 0}

    if file_syms:
        universe = _build_symbol_universe(file_syms, live_keys)
    else:
        universe = sorted(live_keys) if live_keys else list(BIST30_LIKE)

    for s in BIST30_LIKE:
        if s in universe:
            universe.remove(s)
            universe.insert(0, s)

    market: dict[str, dict[str, Any]] = {}
    live_count = 0
    for sym in universe:
        if sym in live and live[sym].get("price", 0) > 0:
            row = live[sym]
            live_count += 1
        else:
            p, c = _demo_quote(sym)
            row = {
                "price": p,
                "change_pct": c,
                "name": NAME_HINTS.get(sym, sym),
                "volume_tl": 0.0,
                "volume_label": "—",
                "high": p,
                "low": p,
                "open": p,
                "bid": 0.0,
                "ask": 0.0,
                "prev_close": p,
                "update_time": "",
            }
        market[sym] = {
            "name": row.get("name") or NAME_HINTS.get(sym, sym),
            "exchange": "BIST",
            "sector": _sector_for(sym),
            "price": float(row["price"]),
            "change_pct": float(row.get("change_pct", 0)),
            "volume_tl": float(row.get("volume_tl") or 0),
            "volume_label": str(row.get("volume_label") or "—"),
            "high": float(row.get("high") or row["price"]),
            "low": float(row.get("low") or row["price"]),
            "open": float(row.get("open") or row["price"]),
            "bid": float(row.get("bid") or 0),
            "ask": float(row.get("ask") or 0),
            "prev_close": float(row.get("prev_close") or row["price"]),
            "update_time": str(row.get("update_time") or ""),
        }
    mode = "live+sync" if live_count > max(20, len(universe) * 0.25) else "demo_fill"
    if live_count == 0:
        mode = "demo"
    meta = {
        "symbolCount": len(market),
        "liveQuotes": live_count,
        "apiSymbols": len(live_keys),
        "mode": mode,
        "symbolsFile": str(symbols_file_path() or ""),
    }
    return market, meta


def get_bist_prices(symbols: list[str]) -> dict[str, dict[str, Any]]:
    all_prices = get_all_bist_prices()
    if not symbols:
        return all_prices
    return {s: all_prices[s] for s in symbols if s in all_prices}


def get_price_history(symbol: str, range: str = "1mo", interval: str = "1d") -> list[dict]:
    return []


def compute_period_changes(symbol: str) -> dict:
    prices = get_all_bist_prices()
    latest = prices.get(symbol, {})
    daily = latest.get("change_pct")
    return {
        "daily": round(daily, 2) if isinstance(daily, (int, float)) else None,
        "weekly": None,
        "monthly": None,
    }


def get_market_news() -> list[dict]:
    """Geriye uyumluluk: birleştirilmiş ekonomi haber akışı."""
    from .news import get_aggregated_market_news

    return get_aggregated_market_news()
