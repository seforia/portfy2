from __future__ import annotations

from calendar import monthrange
from datetime import date
from typing import Any


VIOP_SOURCES = [
    "https://www.borsaistanbul.com/piyasalar/viop",
    "https://www.borsaistanbul.com/piyasalar/viop/vadeli-islem-sozlesmeleri/endeks-vadeli-islem-sozlesmeleri",
    "https://www.borsaistanbul.com/data/kilavuzlar/VIOP_vadeli_islem_sozlesmeleri.pdf",
]

VIOP_UNDERLYINGS = ("XU030", "THYAO", "AKBNK", "GARAN", "ASELS", "TUPRS", "EREGL", "SISE")


def _next_even_expiry(today: date | None = None) -> str:
    today = today or date.today()
    month = today.month
    year = today.year
    while month % 2 != 0:
        month += 1
        if month > 12:
            month = 1
            year += 1
    last_day = monthrange(year, month)[1]
    expiry = date(year, month, last_day)
    if expiry <= today:
        month += 2
        if month > 12:
            month -= 12
            year += 1
        expiry = date(year, month, monthrange(year, month)[1])
    return expiry.isoformat()


def _spot_proxy(symbol: str, market: dict[str, dict[str, Any]]) -> float | None:
    if symbol == "XU030":
        rows = [market[s] for s in ("THYAO", "AKBNK", "GARAN", "ASELS", "TUPRS") if s in market]
        if not rows:
            return None
        return round(sum(float(row.get("price") or 0) for row in rows) * 12, 2)
    row = market.get(symbol)
    if not row:
        return None
    return float(row.get("price") or 0)


def get_viop_contracts(market: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    expiry = _next_even_expiry()
    contracts: list[dict[str, Any]] = []

    for symbol in VIOP_UNDERLYINGS:
        spot = _spot_proxy(symbol, market)
        if not spot or spot <= 0:
            continue

        is_index = symbol == "XU030"
        multiplier = 10 if is_index else 100
        margin_rate = 0.12 if is_index else 0.18
        theoretical_price = round(spot * 1.0125, 2)
        contract_value = theoretical_price * multiplier
        initial_margin = round(contract_value * margin_rate, 2)
        leverage = round(contract_value / initial_margin, 2) if initial_margin else 1.0

        contracts.append(
            {
                "symbol": f"F_{symbol}_{expiry[2:4]}{expiry[5:7]}",
                "underlying": symbol,
                "name": ("BIST 30 Endeks Vadeli" if is_index else f"{symbol} Pay Vadeli"),
                "type": "future",
                "expiry": expiry,
                "settlement": "cash" if is_index else "physical_or_cash_by_contract",
                "multiplier": multiplier,
                "quote": theoretical_price,
                "spot": spot,
                "contractValue": round(contract_value, 2),
                "initialMargin": initial_margin,
                "maintenanceMargin": round(initial_margin * 0.75, 2),
                "impliedLeverage": leverage,
                "priceSource": "theoretical_from_spot",
                "dataQuality": "spec_real_price_theoretical",
            }
        )

    return contracts

