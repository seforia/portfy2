from __future__ import annotations

from typing import Any

import yfinance as yf


INDEX_TICKERS: dict[str, dict[str, str]] = {
    "BIST": {"ticker": "XU100.IS", "label": "BIST"},
    "NASDAQ": {"ticker": "^IXIC", "label": "NASDAQ"},
}


def _as_float(value: Any, default: float = 0.0) -> float:
    try:
        if value is None:
            return default
        return float(value)
    except Exception:
        return default


def fetch_market_summary() -> dict[str, dict[str, Any]]:
    summary: dict[str, dict[str, Any]] = {}
    tickers = [item["ticker"] for item in INDEX_TICKERS.values()]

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

    for key, config in INDEX_TICKERS.items():
        ticker = config["ticker"]
        price = None
        change_pct = None

        try:
            if data is not None and not data.empty:
                frame = data.xs(ticker, axis=1, level=1) if getattr(data.columns, "nlevels", 1) > 1 else data
                closes = frame["Close"].dropna()
                if len(closes.index) > 0:
                    price = _as_float(closes.iloc[-1], 0.0)
                if len(closes.index) >= 2:
                    prev_close = _as_float(closes.iloc[-2], 0.0)
                    if price and prev_close:
                        change_pct = ((price - prev_close) / prev_close) * 100
        except Exception:
            price = None
            change_pct = None

        summary[key] = {
            "label": config["label"],
            "price": round(price, 2) if price else None,
            "changePct": round(change_pct, 2) if change_pct is not None else None,
            "period": "daily",
        }

    return summary
