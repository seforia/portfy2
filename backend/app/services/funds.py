"""TEFAS yatırım fonları — canlı fiyat (tefas-client)."""

from __future__ import annotations

import os
import time
from datetime import date, timedelta
from typing import Any

_CACHE: dict[str, Any] = {"ts": 0.0, "rows": [], "meta": {}}
_CACHE_TTL_SEC = 600.0

DEMO_FUNDS: tuple[dict[str, Any], ...] = (
    {"code": "YAY", "name": "Yapi Kredi Portfoy Birinci Degisken Fon", "price": 8.245631, "marketCap": 2_450_000_000, "investors": 120_000},
    {"code": "TI2", "name": "Is Portfoy Para Piyasasi Fonu", "price": 12.884512, "marketCap": 4_800_000_000, "investors": 210_000},
    {"code": "NNF", "name": "Neo Portfoy Birinci Hisse Senedi Fonu", "price": 54.381205, "marketCap": 1_120_000_000, "investors": 36_000},
    {"code": "MAC", "name": "Marmara Capital Hisse Senedi Fonu", "price": 22.931744, "marketCap": 980_000_000, "investors": 28_000},
    {"code": "AFT", "name": "Ak Portfoy Yeni Teknolojiler Yabanci Hisse Fonu", "price": 6.729445, "marketCap": 3_220_000_000, "investors": 175_000},
)


def _today_or_last_weekday() -> date:
    d = date.today()
    while d.weekday() >= 5:
        d -= timedelta(days=1)
    return d


def _demo_rows(limit: int, source: str = "demo") -> tuple[list[dict[str, Any]], dict[str, Any]]:
    today = _today_or_last_weekday().isoformat()
    rows = [dict(row, date=today) for row in DEMO_FUNDS]
    if limit > 0:
        rows = rows[:limit]
    return rows, {"source": source, "count": len(rows), "asOf": today}


def fetch_yatirim_fonlari(limit: int = 500) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """
    TEFAS’tan YAT fonları (tek toplu istek). Rate limit nedeniyle sunucu tarafında önbelleklenir.
    """
    global _CACHE
    now = time.monotonic()
    if _CACHE["rows"] and (now - float(_CACHE["ts"])) < _CACHE_TTL_SEC:
        rows = list(_CACHE["rows"])
        if limit > 0:
            rows = rows[:limit]
        return rows, dict(_CACHE["meta"])

    if os.getenv("ENABLE_TEFAS_LIVE") != "1":
        rows, meta = _demo_rows(limit, "demo_fast_start")
        _CACHE["ts"] = now
        _CACHE["rows"] = list(rows)
        _CACHE["meta"] = dict(meta)
        return rows, meta

    try:
        from tefas_client import Tefas  # type: ignore[import-untyped]
    except ImportError:
        meta = {"source": "none", "error": "tefas-client kurulu değil", "count": 0}
        rows, meta = _demo_rows(limit, "demo_missing_tefas")
        meta["error"] = "tefas-client kurulu degil"
        return rows, meta

    end = _today_or_last_weekday()
    rows_out: list[dict[str, Any]] = []
    meta: dict[str, Any] = {"source": "tefas", "count": 0, "asOf": end.isoformat()}

    try:
        with Tefas(timeout=2.0) as tefas:
            funds = tefas.fetch(fund_type="YAT", start_date=end, end_date=end)
        for code, fund in funds.items():
            try:
                latest = fund.latest()
            except Exception:
                continue
            price = getattr(latest, "price", None)
            if price is None:
                continue
            title = getattr(fund, "title", code) or code
            rows_out.append(
                {
                    "code": str(code).upper(),
                    "name": str(title),
                    "price": round(float(price), 6),
                    "marketCap": getattr(latest, "market_cap", None),
                    "investors": getattr(latest, "number_of_investors", None),
                    "date": str(getattr(latest, "date", end)),
                }
            )
        rows_out.sort(key=lambda r: r.get("marketCap") or 0, reverse=True)
        meta["count"] = len(rows_out)
        if not rows_out:
            rows_out, meta = _demo_rows(limit, "demo_empty_tefas")
    except Exception as e:
        rows_out, meta = _demo_rows(limit, "demo_tefas_error")
        meta["error"] = str(e)
        print(f"TEFAS fon hatası: {e}")

    _CACHE["ts"] = now
    _CACHE["rows"] = list(rows_out)
    _CACHE["meta"] = dict(meta)

    if limit > 0:
        rows_out = rows_out[:limit]
    return rows_out, meta
