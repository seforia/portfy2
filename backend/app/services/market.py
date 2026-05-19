from __future__ import annotations

import json
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional

SNAPSHOT_FILE = Path(__file__).parent.parent / "data" / "market_snapshots.json"
SNAPSHOT_FILE.parent.mkdir(parents=True, exist_ok=True)

MAX_SNAPSHOTS = 1000


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _backup_corrupted() -> None:
    if SNAPSHOT_FILE.exists():
        backup = SNAPSHOT_FILE.with_suffix(".json.corrupted")
        try:
            SNAPSHOT_FILE.replace(backup)
            print(f"Corrupted snapshot file backed up to {backup}")
        except Exception as e:
            print(f"Failed to backup corrupted file: {e}")


def save_snapshot(snapshot: Dict[str, Any]) -> bool:
    entry = {"createdAt": _now_iso(), "market": snapshot}

    try:
        if SNAPSHOT_FILE.exists():
            with SNAPSHOT_FILE.open("r", encoding="utf-8") as f:
                data = json.load(f)
        else:
            data = []
    except json.JSONDecodeError:
        _backup_corrupted()
        data = []
    except Exception as e:
        print(f"Error reading snapshot file: {e}")
        data = []

    data.append(entry)

    if len(data) > MAX_SNAPSHOTS:
        data = data[-MAX_SNAPSHOTS:]

    tmp = SNAPSHOT_FILE.with_suffix(".json.tmp")
    try:
        with tmp.open("w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        tmp.replace(SNAPSHOT_FILE)
        return True
    except Exception as e:
        print(f"Error saving snapshot: {e}")
        return False


def _load_snapshots() -> List[Dict[str, Any]]:
    if not SNAPSHOT_FILE.exists():
        return []
    try:
        with SNAPSHOT_FILE.open("r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def get_change(period_days: int = 7) -> List[Dict[str, Any]]:
    """Return list of changes per symbol comparing latest snapshot to one around period_days ago."""
    snaps = _load_snapshots()
    if len(snaps) < 2:
        return []

    # find latest and target time
    latest = snaps[-1]
    target_time = datetime.fromisoformat(latest["createdAt"]) - timedelta(days=period_days)

    # find closest snapshot before or equal to target_time
    before = None
    for s in reversed(snaps):
        t = datetime.fromisoformat(s["createdAt"]) if isinstance(s["createdAt"], str) else None
        if t and t <= target_time:
            before = s
            break

    if before is None:
        before = snaps[0]

    latest_market = latest["market"]
    before_market = before["market"]

    out: List[Dict[str, Any]] = []
    for sym, info in latest_market.items():
        before_info = before_market.get(sym)
        if not before_info:
            continue
        latest_price = float(info.get("price", 0))
        before_price = float(before_info.get("price", 0))
        change_abs = latest_price - before_price
        change_pct = (change_abs / before_price * 100) if before_price else 0.0
        out.append({
            "symbol": sym,
            "price": latest_price,
            "change_abs": round(change_abs, 4),
            "change_pct": round(change_pct, 2),
        })
    return out


def list_snapshots(limit: Optional[int] = 100) -> List[Dict[str, Any]]:
    snaps = _load_snapshots()
    return snaps[-limit:]
