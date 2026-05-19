"""Basit dosya+hafıza cache mekanizması.

Kullanım: save_cache(key, obj), load_cache(key) -> obj|None
"""
from __future__ import annotations

import json
import os
from typing import Any

_MEMORY: dict[str, Any] = {}
_CACHE_DIR = os.path.join(os.path.dirname(__file__), '..', '..', 'data')
os.makedirs(_CACHE_DIR, exist_ok=True)


def _path_for(key: str) -> str:
    safe = ''.join([c if c.isalnum() or c in '-_.' else '_' for c in key])
    return os.path.join(_CACHE_DIR, f'cache_{safe}.json')


def save_cache(key: str, obj: Any) -> None:
    try:
        _MEMORY[key] = obj
        path = _path_for(key)
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(obj, f, ensure_ascii=False)
    except Exception:
        pass


def load_cache(key: str) -> Any | None:
    if key in _MEMORY:
        return _MEMORY[key]
    try:
        path = _path_for(key)
        if os.path.exists(path):
            with open(path, 'r', encoding='utf-8') as f:
                obj = json.load(f)
                _MEMORY[key] = obj
                return obj
    except Exception:
        return None
    return None
