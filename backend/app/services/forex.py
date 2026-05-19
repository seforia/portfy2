from __future__ import annotations

import logging
import json
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import httpx

logger = logging.getLogger(__name__)

SNAPSHOT_FILE = Path(__file__).parent.parent / "data" / "fx_snapshots.json"
SNAPSHOT_FILE.parent.mkdir(parents=True, exist_ok=True)

_rates_cache: dict[str, Any] = {"rates": {}, "updated_at": 0.0}
_CACHE_TTL = 120
MAX_SNAPSHOTS = 1000


def _load_snapshots() -> list[dict[str, Any]]:
    if not SNAPSHOT_FILE.exists():
        return []
    try:
        with SNAPSHOT_FILE.open("r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, list) else []
    except Exception as exc:
        logger.warning("FX snapshot read failed: %s", exc)
        return []


def _save_snapshot(rates: dict[str, float]) -> None:
    if not rates:
        return

    snapshots = _load_snapshots()
    now = datetime.now(timezone.utc)
    last_created_at = snapshots[-1].get("createdAt") if snapshots else None
    try:
        if last_created_at and now - datetime.fromisoformat(last_created_at) < timedelta(minutes=15):
            return
    except Exception:
        pass

    snapshots.append({"createdAt": now.isoformat(), "rates": rates})
    snapshots = snapshots[-MAX_SNAPSHOTS:]

    tmp = SNAPSHOT_FILE.with_suffix(".json.tmp")
    try:
        with tmp.open("w", encoding="utf-8") as f:
            json.dump(snapshots, f, ensure_ascii=False, indent=2)
        tmp.replace(SNAPSHOT_FILE)
    except Exception as exc:
        logger.warning("FX snapshot write failed: %s", exc)


def _rate_changes_24h(current: dict[str, float]) -> dict[str, float | None]:
    snapshots = _load_snapshots()
    if not snapshots or not current:
        return {key: None for key in current}

    now = datetime.now(timezone.utc)
    target = now - timedelta(hours=24)
    previous = None

    for snap in reversed(snapshots):
        try:
            created_at = datetime.fromisoformat(str(snap.get("createdAt")))
        except Exception:
            continue
        if created_at <= target:
            previous = snap
            break

    if previous is None:
        try:
            oldest_created_at = datetime.fromisoformat(str(snapshots[0].get("createdAt")))
        except Exception:
            oldest_created_at = now
        if now - oldest_created_at < timedelta(hours=20):
            return {key: None for key in current}
        previous = snapshots[0]

    previous_rates = previous.get("rates") if isinstance(previous, dict) else {}
    changes: dict[str, float | None] = {}
    for key, value in current.items():
        old = previous_rates.get(key) if isinstance(previous_rates, dict) else None
        try:
            current_value = float(value)
            old_value = float(old)
            changes[key] = round(((current_value - old_value) / old_value) * 100, 2) if old_value else None
        except Exception:
            changes[key] = None
    return changes


def _fetch_rates() -> dict[str, float]:
    now = time.time()
    if now - _rates_cache["updated_at"] < _CACHE_TTL:
        return _rates_cache["rates"]

    try:
        resp = httpx.get("https://open.er-api.com/v6/latest/USD", timeout=10)
        if resp.status_code == 200:
            data = resp.json()
            rates = data.get("rates", {})
            try_rate = float(rates.get("TRY") or 32.0)
            eur_rate = float(rates.get("EUR") or 0.92)
            gbp_rate = float(rates.get("GBP") or 0.79)
            _rates_cache["rates"] = {
                "USDTRY": try_rate,
                "EURTRY": try_rate / eur_rate if eur_rate else 34.5,
                "GBPTRY": try_rate / gbp_rate if gbp_rate else 40.0,
                "EURUSD": eur_rate,
                "GBPUSD": gbp_rate,
                "XAUUSD": 2350.0,
                "XAGUSD": 28.0,
            }
            _rates_cache["updated_at"] = now
            _save_snapshot(_rates_cache["rates"])
            return _rates_cache["rates"]
    except Exception as exc:
        logger.warning("FX rates fetch failed: %s", exc)

    fallback = _rates_cache["rates"]
    if fallback:
        return fallback

    return {"USDTRY": 32.0, "EURTRY": 34.5, "GBPTRY": 40.0, "EURUSD": 0.92, "GBPUSD": 0.79, "XAUUSD": 2350.0, "XAGUSD": 28.0}


def get_rates() -> dict[str, float]:
    return dict(_fetch_rates())


def get_rate_changes_24h() -> dict[str, float | None]:
    rates = _fetch_rates()
    return _rate_changes_24h(rates)


def try_convert_to_tl(price: float, exchange: str, rates: dict[str, float]) -> tuple[float, str]:
    if exchange in ("BIST",):
        return price, "₺"
    usd_try = rates.get("USDTRY", 32.0)
    if exchange in ("NASDAQ", "CRYPTO", "GLOBAL"):
        return round(price * usd_try, 2), "$"
    return price, "₺"
