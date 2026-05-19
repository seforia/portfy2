"""Varant ve emtia verisi sağlama servisi."""

from __future__ import annotations

import hashlib
import random
from datetime import datetime, timezone
from typing import Any

import yfinance as yf

WARRANTS = [
    {"symbol": "AKBNK_C", "name": "Akbank Alım Varantı", "underlying": "AKBNK", "type": "CALL", "strike": 65.0, "expiry": "2026-06-30", "multiplier": 24.0},
    {"symbol": "AKBNK_P", "name": "Akbank Satım Varantı", "underlying": "AKBNK", "type": "PUT", "strike": 52.0, "expiry": "2026-07-12", "multiplier": 24.0},
    {"symbol": "THYAO_C", "name": "THYAO Alım Varantı", "underlying": "THYAO", "type": "CALL", "strike": 320.0, "expiry": "2026-06-28", "multiplier": 28.0},
    {"symbol": "THYAO_P", "name": "THYAO Satım Varantı", "underlying": "THYAO", "type": "PUT", "strike": 285.0, "expiry": "2026-08-08", "multiplier": 28.0},
    {"symbol": "GARAN_C", "name": "Garanti Alım Varantı", "underlying": "GARAN", "type": "CALL", "strike": 100.0, "expiry": "2026-06-15", "multiplier": 22.0},
    {"symbol": "GARAN_P", "name": "Garanti Satım Varantı", "underlying": "GARAN", "type": "PUT", "strike": 87.0, "expiry": "2026-07-20", "multiplier": 22.0},
    {"symbol": "EREGL_C", "name": "Ereğli Alım Varantı", "underlying": "EREGL", "type": "CALL", "strike": 58.0, "expiry": "2026-06-25", "multiplier": 20.0},
    {"symbol": "EREGL_P", "name": "Ereğli Satım Varantı", "underlying": "EREGL", "type": "PUT", "strike": 48.0, "expiry": "2026-07-18", "multiplier": 20.0},
    {"symbol": "TUPRS_C", "name": "Tüpraş Alım Varantı", "underlying": "TUPRS", "type": "CALL", "strike": 220.0, "expiry": "2026-07-30", "multiplier": 26.0},
    {"symbol": "ASELS_C", "name": "Aselsan Alım Varantı", "underlying": "ASELS", "type": "CALL", "strike": 72.0, "expiry": "2026-08-10", "multiplier": 25.0},
    {"symbol": "BIMAS_C", "name": "BIMAS Alım Varantı", "underlying": "BIMAS", "type": "CALL", "strike": 520.0, "expiry": "2026-08-18", "multiplier": 34.0},
    {"symbol": "KCHOL_C", "name": "Koç Holding Alım Varantı", "underlying": "KCHOL", "type": "CALL", "strike": 240.0, "expiry": "2026-06-22", "multiplier": 24.0},
    {"symbol": "TCELL_C", "name": "Turkcell Alım Varantı", "underlying": "TCELL", "type": "CALL", "strike": 102.0, "expiry": "2026-07-05", "multiplier": 23.0},
    {"symbol": "FROTO_C", "name": "Ford Otosan Alım Varantı", "underlying": "FROTO", "type": "CALL", "strike": 1020.0, "expiry": "2026-08-28", "multiplier": 40.0},
]

UNDERLYING_BASES = {
    "AKBNK": 55.0,
    "THYAO": 300.0,
    "GARAN": 92.0,
    "EREGL": 52.0,
    "TUPRS": 210.0,
    "ASELS": 74.0,
    "BIMAS": 510.0,
    "KCHOL": 245.0,
    "TCELL": 98.0,
    "FROTO": 980.0,
}

COMMODITIES = [
    {"symbol": "XAU", "name": "Altın (Ons)", "base_price": 2350.0},
    {"symbol": "XAG", "name": "Gümüş (Ons)", "base_price": 28.5},
    {"symbol": "BRENT", "name": "Brent Petrol", "base_price": 82.3},
    {"symbol": "WTI", "name": "Ham Petrol (WTI)", "base_price": 78.5},
    {"symbol": "NGAS", "name": "Doğalgaz", "base_price": 2.5},
    {"symbol": "COPPER", "name": "Bakır", "base_price": 4.6},
    {"symbol": "WHEAT", "name": "Buğday", "base_price": 605.0},
    {"symbol": "CORN", "name": "Mısır", "base_price": 450.0},
]

def get_warrants() -> list[dict[str, Any]]:
    """Canlı dayanak fiyatına bağlı varant fiyatları üretir; feed yoksa deterministik fallback kullanır."""
    result: list[dict[str, Any]] = []
    underlying_prices = _fetch_underlying_prices({w["underlying"] for w in WARRANTS})
    for w in WARRANTS:
        underlying = str(w["underlying"])
        base_price = UNDERLYING_BASES.get(underlying, 100.0)
        source = "live" if underlying in underlying_prices else "synthetic"
        underlying_row = underlying_prices.get(underlying) or {}
        underlying_price = float(underlying_row.get("price") or _fallback_price(underlying, base_price))
        underlying_change = float(underlying_row.get("change_pct") or _fallback_change(underlying))
        strike = float(w["strike"])
        multiplier = float(w.get("multiplier") or 24.0)
        intrinsic = max(0.0, underlying_price - strike) if w["type"] == "CALL" else max(0.0, strike - underlying_price)
        time_value = max(0.12, strike * 0.0015 + abs(underlying_change) * 0.015)
        price = round(max(0.12, intrinsic / max(10.0, multiplier) + time_value), 2)
        change_pct = round((underlying_change * 1.7) + _noise_for_symbol(w["symbol"], 1.6), 2)
        volume_tl = int(max(50_000, (underlying_price * 1000) * (1 + abs(underlying_change) / 100)))
        result.append({
            **w,
            "price": price,
            "changePct": change_pct,
            "volume_tl": volume_tl,
            "underlyingPrice": round(underlying_price, 2),
            "underlyingChangePct": round(underlying_change, 2),
            "source": source,
            "update_time": underlying_row.get("update_time") or datetime.now(timezone.utc).isoformat(),
        })
    return result


def _noise_for_symbol(symbol: str, spread: float) -> float:
    digest = hashlib.sha256(symbol.encode("utf-8")).hexdigest()
    value = int(digest[:8], 16) % 1000
    return round(((value / 1000.0) - 0.5) * spread, 2)


def _fallback_price(symbol: str, base_price: float) -> float:
    return round(base_price * (1 + _noise_for_symbol(symbol, 0.08) / 100), 2)


def _fallback_change(symbol: str) -> float:
    return round(_noise_for_symbol(symbol, 3.0), 2)


def _fetch_underlying_prices(symbols: set[str]) -> dict[str, dict[str, Any]]:
    if not symbols:
        return {}
    tickers = [f"{sym}.IS" for sym in sorted(symbols)]
    try:
        data = yf.download(
            tickers=" ".join(tickers),
            period="2d",
            interval="1d",
            progress=False,
            threads=True,
            timeout=8,
        )
    except Exception:
        return {}

    out: dict[str, dict[str, Any]] = {}
    if data is None or getattr(data, "empty", True):
        return out

    for symbol in sorted(symbols):
        ticker = f"{symbol}.IS"
        try:
            if getattr(data.columns, "nlevels", 1) > 1:
                frame = data.xs(ticker, axis=1, level=1)
            else:
                frame = data
            closes = frame["Close"].dropna()
            if len(closes) == 0:
                continue
            price = float(closes.iloc[-1])
            prev_close = float(closes.iloc[-2]) if len(closes) >= 2 else price
            change_pct = ((price - prev_close) / prev_close * 100) if prev_close else 0.0
            out[symbol] = {
                "price": price,
                "change_pct": round(change_pct, 2),
                "update_time": datetime.now(timezone.utc).isoformat(),
            }
        except Exception:
            continue
    return out

def get_commodities() -> list[dict[str, Any]]:
    """Canlı emtia fiyatlarını yfinance ile almaya çalışır; başarısız olursa simülasyon döner."""
    symbols_map = {
        "XAU": "GC=F",
        "XAG": "SI=F",
        "BRENT": "BZ=F",
        "WTI": "CL=F",
        "NGAS": "NG=F",
        "COPPER": "HG=F",
        "WHEAT": "ZW=F",
        "CORN": "ZC=F",
    }
    try:
        yahoo_syms = list(symbols_map.values())
        data = yf.download(
            tickers=" ".join(yahoo_syms),
            period="2d",
            interval="1d",
            progress=False,
            threads=True,
            timeout=6,
        )

        output: list[dict[str, Any]] = []
        for local_sym, yf_sym in symbols_map.items():
            try:
                if data is not None and not data.empty:
                    frame = data.xs(yf_sym, axis=1, level=1) if getattr(data.columns, "nlevels", 1) > 1 else data
                    closes = frame["Close"].dropna()
                    if len(closes) > 0:
                        price = round(float(closes.iloc[-1]), 2)
                    else:
                        price = 0.0
                    if len(closes) >= 2:
                        prev_close = float(closes.iloc[-2])
                        change_pct = round((price - prev_close) / prev_close * 100, 2) if prev_close else 0.0
                    else:
                        change_pct = 0.0
                else:
                    price = 0.0
                    change_pct = 0.0
            except Exception:
                base = next((c["base_price"] for c in COMMODITIES if c["symbol"] == local_sym), 0)
                price = round(base * random.uniform(0.98, 1.02), 2)
                change_pct = round(random.uniform(-2.0, 2.0), 2)

            name = next((c["name"] for c in COMMODITIES if c["symbol"] == local_sym), local_sym)
            output.append({
                "symbol": local_sym,
                "name": name,
                "price": price,
                "changePct": change_pct,
            })

        if all(o["price"] == 0.0 for o in output):
            raise ValueError("All prices are zero, data fetch failed")

        return output
    except Exception as e:
        print(f"Commodities fetch error: {e}")
        result = []
        for c in COMMODITIES:
            price = round(c["base_price"] * random.uniform(0.98, 1.02), 2)
            change_pct = round(random.uniform(-2.0, 2.0), 2)
            result.append({
                "symbol": c["symbol"],
                "name": c["name"],
                "price": price,
                "changePct": change_pct,
            })
        return result
