"""NASDAQ live quote service via yfinance."""

from __future__ import annotations

import hashlib
from typing import Any

import yfinance as yf

NASDAQ_SYMBOLS: tuple[str, ...] = (
    "AAPL",
    "MSFT",
    "NVDA",
    "AMZN",
    "GOOGL",
    "META",
    "TSLA",
    "AMD",
    "NFLX",
    "INTC",
    "QCOM",
    "AVGO",
)

NASDAQ_NAME_HINTS: dict[str, str] = {
    "AAPL": "Apple Inc.",
    "MSFT": "Microsoft Corp.",
    "NVDA": "NVIDIA Corp.",
    "AMZN": "Amazon.com Inc.",
    "GOOGL": "Alphabet Class A",
    "META": "Meta Platforms",
    "TSLA": "Tesla Inc.",
    "AMD": "Advanced Micro Devices",
    "NFLX": "Netflix Inc.",
    "INTC": "Intel Corp.",
    "QCOM": "Qualcomm Inc.",
    "AVGO": "Broadcom Inc.",
}

NASDAQ_SECTOR_HINTS: dict[str, str] = {
    "AAPL": "Technology",
    "MSFT": "Technology",
    "NVDA": "Semiconductors",
    "AMZN": "Consumer",
    "GOOGL": "Communication",
    "META": "Communication",
    "TSLA": "Automotive",
    "AMD": "Semiconductors",
    "NFLX": "Communication",
    "INTC": "Semiconductors",
    "QCOM": "Semiconductors",
    "AVGO": "Semiconductors",
}


def _as_float(value: Any, default: float = 0.0) -> float:
    try:
        if value is None:
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def _format_volume(value: float) -> str:
    if value <= 0:
        return "-"
    if value >= 1_000_000_000:
        return f"{value / 1_000_000_000:.2f}B"
    if value >= 1_000_000:
        return f"{value / 1_000_000:.1f}M"
    if value >= 1_000:
        return f"{value / 1_000:.0f}K"
    return f"{value:.0f}"


def _demo_quote(sym: str) -> tuple[float, float, float]:
    h = int(hashlib.sha256(sym.encode("utf-8")).hexdigest()[:12], 16)
    price = 30.0 + (h % 50000) / 100.0
    change_pct = ((h // 11) % 900 - 450) / 100.0
    volume = 1_000_000 + (h % 90_000_000)
    return round(price, 2), round(change_pct, 2), float(volume)


def fetch_nasdaq_rows(symbols: list[str] | None = None) -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    tickers = symbols or list(NASDAQ_SYMBOLS)
    out: dict[str, dict[str, Any]] = {}
    live_count = 0

    try:
        data = yf.download(
            tickers=" ".join(tickers),
            period="5d",
            interval="1d",
            progress=False,
            threads=True,
            timeout=6,
        )
    except Exception:
        data = None

    for sym in tickers:
        last_price = 0.0
        prev_close = 0.0
        day_high = 0.0
        day_low = 0.0
        day_open = 0.0
        volume = 0.0

        try:
            if data is not None and not data.empty:
                frame = data.xs(sym, axis=1, level=1) if getattr(data.columns, "nlevels", 1) > 1 else data
                closes = frame["Close"].dropna()
                if len(closes.index) > 0:
                    last_price = _as_float(closes.iloc[-1], 0.0)
                if len(closes.index) >= 2:
                    prev_close = _as_float(closes.iloc[-2], last_price)
                day_high = _as_float(frame["High"].dropna().iloc[-1], last_price)
                day_low = _as_float(frame["Low"].dropna().iloc[-1], last_price)
                day_open = _as_float(frame["Open"].dropna().iloc[-1], last_price)
                volume = _as_float(frame["Volume"].dropna().iloc[-1], 0.0)
        except Exception:
            pass

        is_live = last_price > 0
        if not is_live:
            last_price, change_pct, volume = _demo_quote(sym)
            prev_close = last_price / (1 + change_pct / 100) if change_pct != -100 else last_price
            day_high = max(last_price, prev_close)
            day_low = min(last_price, prev_close)
            day_open = prev_close
        else:
            live_count += 1
            if prev_close <= 0:
                prev_close = last_price
            change_pct = ((last_price - prev_close) / prev_close) * 100 if prev_close > 0 else 0.0

        out[sym] = {
            "name": NASDAQ_NAME_HINTS.get(sym, sym),
            "exchange": "NASDAQ",
            "asset_class": "equity",
            "sector": NASDAQ_SECTOR_HINTS.get(sym, "US Equities"),
            "price": round(last_price, 2),
            "change_pct": round(change_pct, 2),
            "volume_tl": volume,
            "volume_label": _format_volume(volume),
            "high": round(day_high, 2),
            "low": round(day_low, 2),
            "open": round(day_open, 2),
            "bid": 0.0,
            "ask": 0.0,
            "prev_close": round(prev_close, 2),
            "update_time": "",
        }

    meta = {
        "symbolCount": len(tickers),
        "liveQuotes": live_count,
        "mode": "live" if live_count > 0 else "unavailable",
    }
    return out, meta
