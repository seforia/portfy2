from __future__ import annotations

import asyncio
import copy
import logging
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Any, Literal
from zoneinfo import ZoneInfo

from fastapi import FastAPI, Header, HTTPException, Query, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .services.auth import register_user, login_user, get_user_by_token, logout_user, list_registered_users
from .services.forex import get_rate_changes_24h, get_rates, try_convert_to_tl
from .services.firebase import get_firebase_status, persist_trade_snapshot
from .services.gemini import build_ai_agent_trading_plan, build_ai_coach_report, get_gemini_status, generate_transaction_tutorial, generate_symbol_insight, chat_with_ai_coach
from .settings import settings
from .services.coach_engine import build_professional_coach_report, chat_with_coach, get_appropriate_disclaimer, log_coach_interaction
from .services.binance import get_crypto_prices
from .services.cache import load_cache, save_cache
from .services.bist import (
    BIST30_LIKE,
    bootstrap_market_rows,
    get_market_news,
)
from .services.nasdaq import fetch_nasdaq_rows
from .services.funds import fetch_yatirim_fonlari
from .services.warrants import get_warrants, get_commodities
from .services.market import save_snapshot, get_change, list_snapshots
from .services.viop import VIOP_SOURCES, get_viop_contracts
from .services.suitability import get_questions as get_suitability_questions, evaluate_answers as evaluate_suitability
from .services.indices import fetch_market_summary

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(name)s: %(message)s')
logger = logging.getLogger(__name__)

app = FastAPI(title='BISTMind AI API', version='0.1.0')

@app.get('/')
def root() -> dict[str, str]:
    return {"status": "ok", "app": "BorsaArena API"}

app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)

INITIAL_CASH = 100_000.0
INITIAL_CRYPTO_USDT = 10_000.0
ISTANBUL_TZ = ZoneInfo('Europe/Istanbul')
BIST_SESSION_START_HOUR = 10
BIST_SESSION_END_HOUR = 18

market: dict[str, dict[str, Any]] = {}
market_meta: dict[str, Any] = {}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _previous_bist_business_day(value: datetime) -> datetime:
    current = value.astimezone(ISTANBUL_TZ)
    while current.weekday() >= 5:
        current -= timedelta(days=1)
    return current


def _bist_session_datetime(days_back: int = 0, slot_seed: int = 0) -> datetime:
    """Return a realistic BIST Pay Market timestamp, weekdays 10:00-18:00 Istanbul time."""
    base = _previous_bist_business_day(datetime.now(ISTANBUL_TZ) - timedelta(days=max(0, days_back)))
    minutes_in_session = (BIST_SESSION_END_HOUR - BIST_SESSION_START_HOUR) * 60
    minute_offset = 5 + (abs(slot_seed) % max(1, minutes_in_session - 10))
    hour = BIST_SESSION_START_HOUR + minute_offset // 60
    minute = minute_offset % 60
    return base.replace(hour=hour, minute=minute, second=0, microsecond=0)


def _bist_execution_datetime_now() -> datetime:
    """Use current Istanbul time if market is open; otherwise snap to the last full BIST session."""
    now = datetime.now(ISTANBUL_TZ)
    session_day = _previous_bist_business_day(now)
    is_business_day = now.weekday() < 5
    is_open = is_business_day and BIST_SESSION_START_HOUR <= now.hour < BIST_SESSION_END_HOUR
    if is_open:
        return now.replace(second=0, microsecond=0)
    if is_business_day and now.hour < BIST_SESSION_START_HOUR:
        session_day -= timedelta(days=1)
        session_day = _previous_bist_business_day(session_day)
    return session_day.replace(hour=17, minute=55, second=0, microsecond=0)


def _with_market_update_meta(meta: dict[str, Any]) -> dict[str, Any]:
    live_quotes = int(meta.get('liveQuotes', 0) or 0)
    symbol_count = int(meta.get('symbolCount', len(market)) or 0)
    mode = str(meta.get('mode') or '')
    live_coverage = (live_quotes / symbol_count) if symbol_count else 0.0
    return {
        **meta,
        'lastUpdatedAt': _now_iso(),
        'liveCoverage': round(live_coverage, 4),
        'isLive': live_quotes > 0 and mode != 'demo',
        'staleWarning': live_quotes == 0 or mode == 'demo',
    }


def _merge_additional_assets_into_market(target: dict[str, dict[str, Any]]) -> dict[str, Any]:
    """Kripto + emtia + varant + fon evrenini tek market sözlüğüne ekler."""
    counts = {'crypto': 0, 'commodities': 0, 'warrants': 0, 'funds': 0}

    try:
        prices = get_crypto_prices()
        for sym, info in prices.items():
            key = f'CRYPTO:{sym.upper()}'
            target[key] = {
                'name': info.get('name') or sym,
                'exchange': 'CRYPTO',
                'asset_class': 'crypto',
                'sector': 'Kripto',
                'price': round(float(info.get('price') or 0), 6),
                'change_pct': round(float(info.get('change_24h') or 0), 2),
                'volume_tl': float(info.get('market_cap') or 0),
                'volume_label': 'Canlı',
                'high': None,
                'low': None,
                'open': None,
                'bid': None,
                'ask': None,
                'prev_close': None,
                'update_time': '',
            }
            counts['crypto'] += 1
    except Exception:
        pass

    try:
        for c in get_commodities():
            key = f"CMD:{str(c.get('symbol', '')).upper()}"
            if key == 'CMD:':
                continue
            price = float(c.get('price') or 0)
            if price <= 0:
                continue
            target[key] = {
                'name': str(c.get('name') or key),
                'exchange': 'GLOBAL',
                'asset_class': 'commodity',
                'sector': 'Emtia',
                'price': round(price, 4),
                'change_pct': round(float(c.get('changePct') or 0), 2),
                'volume_tl': 0.0,
                'volume_label': '—',
                'high': None,
                'low': None,
                'open': None,
                'bid': None,
                'ask': None,
                'prev_close': None,
                'update_time': '',
            }
            counts['commodities'] += 1
    except Exception:
        pass

    try:
        for w in get_warrants():
            sym = str(w.get('symbol') or '').upper()
            if not sym:
                continue
            target[sym] = {
                'name': str(w.get('name') or sym),
                'exchange': 'BIST',
                'asset_class': 'warrant',
                'sector': 'Varant',
                'price': round(float(w.get('price') or 0), 4),
                'change_pct': round(float(w.get('changePct') or 0), 2),
                'volume_tl': float(w.get('volume_tl') or 0),
                'volume_label': '—',
                'high': None,
                'low': None,
                'open': None,
                'bid': None,
                'ask': None,
                'prev_close': None,
                'update_time': '',
            }
            counts['warrants'] += 1
    except Exception:
        pass

    try:
        funds_rows, _ = fetch_yatirim_fonlari(limit=250)
        for f in funds_rows:
            code = str(f.get('code') or '').upper()
            if not code:
                continue
            key = f'FON:{code}'
            price = float(f.get('price') or 0)
            if price <= 0:
                continue
            target[key] = {
                'name': str(f.get('name') or code),
                'exchange': 'BIST',
                'asset_class': 'fund',
                'sector': 'Fon',
                'price': round(price, 6),
                'change_pct': 0.0,
                'volume_tl': float(f.get('marketCap') or 0),
                'volume_label': 'TEFAS',
                'high': None,
                'low': None,
                'open': None,
                'bid': None,
                'ask': None,
                'prev_close': None,
                'update_time': str(f.get('date') or ''),
            }
            counts['funds'] += 1
    except Exception:
        pass

    return counts


bist_rows, bist_meta = bootstrap_market_rows()
nasdaq_rows, nasdaq_meta = fetch_nasdaq_rows()
market.update(bist_rows)
market.update(nasdaq_rows)
extra_counts = _merge_additional_assets_into_market(market)
market_meta = _with_market_update_meta({
    **bist_meta,
    'bist': bist_meta,
    'nasdaq': nasdaq_meta,
    'extras': extra_counts,
    'symbolCount': len(market),
    'liveQuotes': int(bist_meta.get('liveQuotes', 0)) + int(nasdaq_meta.get('liveQuotes', 0)) + int(extra_counts.get('crypto', 0)) + int(extra_counts.get('commodities', 0)) + int(extra_counts.get('warrants', 0)) + int(extra_counts.get('funds', 0)),
})

portfolio_sessions: dict[str, dict[str, Any]] = {}
session_display_names: dict[str, str] = {}

_ARENA_BOT_NAMES: tuple[str, ...] = (
    'IstanbulAlpha',
    'AnkaraQuant',
    'IzmirFlow',
    'BursaValue',
    'TrakyaSwing',
    'CapadociaLong',
    'MarmaraDelta',
    'AegeanBlue',
    'BlackSeaRock',
    'TaurusHedge',
    'EdirneSpread',
    'KonyaMomentum',
    'AntalyaDividend',
)

_MODEL_PORTFOLIOS: tuple[dict[str, Any], ...] = (
    {
        'name': 'Is Yatirim Model Portfoy',
        'provider': 'Is Yatirim',
        'theme': 'BIST buyume ve likidite',
        'symbols': ('THYAO', 'KCHOL', 'ASELS', 'AKBNK', 'TUPRS'),
        'weights': (24, 22, 20, 18, 16),
        'discipline': 94,
    },
    {
        'name': 'Ak Yatirim Model Portfoy',
        'provider': 'Ak Yatirim',
        'theme': 'Dengeli buyuk olcek',
        'symbols': ('BIMAS', 'GARAN', 'FROTO', 'TCELL', 'EREGL'),
        'weights': (23, 21, 20, 19, 17),
        'discipline': 91,
    },
    {
        'name': 'Global Teknoloji Modeli',
        'provider': 'Arena Research',
        'theme': 'NASDAQ teknoloji karmasi',
        'symbols': ('NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN'),
        'weights': (26, 22, 20, 17, 15),
        'discipline': 88,
    },
)


def _parse_trade_ts(ts: str) -> datetime:
    try:
        return datetime.strptime(ts, '%d.%m.%Y %H:%M')
    except ValueError:
        try:
            return datetime.fromisoformat(ts)
        except ValueError:
            return datetime.now(timezone.utc)


def _filter_trades_by_period(trades: list[dict], period: str) -> list[dict]:
    now = datetime.now(timezone.utc)
    if period == 'daily':
        start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    elif period == 'weekly':
        start = now - timedelta(days=now.weekday())
        start = start.replace(hour=0, minute=0, second=0, microsecond=0)
    elif period == 'monthly':
        start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    else:
        return list(trades)
    result = []
    for t in trades:
        ts = t.get('timestamp_iso') or t.get('timestamp', '')
        try:
            if isinstance(ts, str):
                t_dt = _parse_trade_ts(ts)
                if t_dt.replace(tzinfo=timezone.utc) >= start:
                    result.append(t)
            elif isinstance(ts, datetime):
                if ts >= start:
                    result.append(t)
        except Exception:
            result.append(t)
    return result


def _compute_period_return(trades: list[dict], holdings: dict, cash: float, period: str) -> tuple[float, float, int]:
    period_trades = _filter_trades_by_period(trades, period)
    realized = sum(float(t.get('realizedPnl', 0)) for t in period_trades if t.get('side') == 'SELL')
    pv = cash
    for sym, pos in holdings.items():
        if sym not in market:
            continue
        pv += pos['quantity'] * market[sym]['price']
    total_return = pv - INITIAL_CASH
    period_return = realized + (pv - cash - (pv - cash - realized))
    discipline = max(35, 90 - len(period_trades) * 2 + (8 if holdings else 0))
    return round(total_return, 2), round(realized, 2), discipline


def _blank_portfolio() -> dict[str, Any]:
    return {
        'cash': INITIAL_CASH,
        'holdings': {},
        'trades': [],
        'next_trade_id': 1,
        'portfolio_history': [{'date': _now_iso(), 'value': INITIAL_CASH}],
        'academy_progress': [],
        'viop_positions': {},
        'viop_trades': [],
        'next_viop_trade_id': 1,
    }


def resolve_session_id(x_session_id: str | None) -> str:
    raw = (x_session_id or '').strip()
    if not raw:
        return 'demo-public'
    return raw[:96]


def get_session_portfolio(x_session_id: str | None) -> tuple[str, dict[str, Any]]:
    sid = resolve_session_id(x_session_id)
    if sid not in portfolio_sessions:
        portfolio_sessions[sid] = copy.deepcopy(_blank_portfolio())
    return sid, portfolio_sessions[sid]


def _ensure_registered_user_sessions() -> None:
    """Mirror registered auth users into leaderboard session pool."""
    for user in list_registered_users():
        email = str(user.get('email') or '').strip().lower()
        if not email:
            continue
        sid = 'user:' + email[:64]
        if sid not in portfolio_sessions:
            portfolio_sessions[sid] = copy.deepcopy(_blank_portfolio())
        dname = str(user.get('display_name') or '').strip()
        if dname and sid not in session_display_names:
            session_display_names[sid] = dname[:32]


def portfolio_total_value(sess: dict[str, Any]) -> float:
    pv = float(sess['cash'])
    for sym, pos in sess['holdings'].items():
        if sym not in market:
            continue
        pv += pos['quantity'] * market[sym]['price']
    pv += _viop_equity(sess)
    return pv


def _viop_contract_map() -> dict[str, dict[str, Any]]:
    return {row['symbol']: row for row in get_viop_contracts(market)}


def _viop_equity(sess: dict[str, Any]) -> float:
    contracts = _viop_contract_map()
    total = 0.0
    for symbol, pos in sess.get('viop_positions', {}).items():
        spec = contracts.get(symbol)
        if not spec:
            continue
        current = float(spec['quote'])
        entry = float(pos.get('entry_price') or current)
        qty = int(pos.get('contracts') or 0)
        side = str(pos.get('side') or 'LONG')
        direction = 1 if side == 'LONG' else -1
        pnl = (current - entry) * float(spec['multiplier']) * qty * direction
        total += float(pos.get('margin_used') or 0) + pnl
    return total


def _viop_view(sess: dict[str, Any]) -> dict[str, Any]:
    contracts = _viop_contract_map()
    positions = []
    margin_used = 0.0
    unrealized_pnl = 0.0
    for symbol, pos in sess.get('viop_positions', {}).items():
        spec = contracts.get(symbol)
        if not spec:
            continue
        current = float(spec['quote'])
        entry = float(pos.get('entry_price') or current)
        qty = int(pos.get('contracts') or 0)
        side = str(pos.get('side') or 'LONG')
        direction = 1 if side == 'LONG' else -1
        pnl = (current - entry) * float(spec['multiplier']) * qty * direction
        margin = float(pos.get('margin_used') or 0)
        margin_used += margin
        unrealized_pnl += pnl
        positions.append({
            'symbol': symbol,
            'side': side,
            'contracts': qty,
            'entryPrice': round(entry, 2),
            'currentPrice': round(current, 2),
            'marginUsed': round(margin, 2),
            'unrealizedPnl': round(pnl, 2),
            'notional': round(current * float(spec['multiplier']) * qty, 2),
            'underlying': spec['underlying'],
        })
    return {
        'cash': round(float(sess['cash']), 2),
        'marginUsed': round(margin_used, 2),
        'unrealizedPnl': round(unrealized_pnl, 2),
        'equity': round(float(sess['cash']) + margin_used + unrealized_pnl, 2),
        'contracts': list(contracts.values()),
        'positions': positions,
        'trades': list(sess.get('viop_trades', []))[:20],
        'meta': {
            'sources': VIOP_SOURCES,
            'dataQuality': 'Contract specs are modeled from Borsa Istanbul product rules; quotes are theoretical when live VIOP data is unavailable.',
        },
    }

# Kripto portföy
crypto_state = {
    'usdt': INITIAL_CRYPTO_USDT,
    'holdings': {},
    'trades': [],
    'next_trade_id': 1,
}

# Gemini AI yatırım ajanı — kullanıcıdan bağımsız sanal portföy
ai_agent_state = {
    'cash': INITIAL_CASH,
    'holdings': {},
    'trades': [],
    'next_trade_id': 1,
    'last_analysis': '',
    'last_plan_source': 'demo',
}

ai_autopilot_state: dict[str, Any] = {'last_tick': None, 'error': None}


class TradeIn(BaseModel):
    symbol: str = Field(min_length=2, max_length=32)
    side: Literal['BUY', 'SELL']
    quantity: float = Field(gt=0, le=1000000)
    leverage: float = Field(default=1.0, ge=1.0, le=10.0)


class CryptoTradeIn(BaseModel):
    symbol: str = Field(min_length=2, max_length=10)
    side: Literal['BUY', 'SELL']
    amount: float = Field(gt=0)  # USDT miktarı
    leverage: float = Field(default=1.0, ge=1.0, le=50.0)


class ViopTradeIn(BaseModel):
    symbol: str = Field(min_length=2, max_length=32)
    side: Literal['LONG', 'SHORT', 'CLOSE']
    contracts: int = Field(gt=0, le=1000)


class SessionDisplayIn(BaseModel):
    displayName: str = Field(min_length=2, max_length=32)
    initialCash: float | None = None
    isGuest: bool = False

class AuthRegisterIn(BaseModel):
    email: str = Field(min_length=5, max_length=128)
    password: str = Field(min_length=6, max_length=128)
    displayName: str = Field(min_length=2, max_length=32)

class AuthLoginIn(BaseModel):
    email: str = Field(min_length=5, max_length=128)
    password: str = Field(min_length=1, max_length=128)

class HoldingOut(BaseModel):
    symbol: str
    quantity: float
    average_cost: float
    current_price: float
    value: float
    pnl: float


class TradeOut(BaseModel):
    id: int
    symbol: str
    side: Literal['BUY', 'SELL']
    quantity: float
    price: float
    timestamp: str
    emotion_tag: str


def _try_apply_bist_trade(
    portfolio: dict,
    symbol: str,
    side: Literal['BUY', 'SELL'],
    quantity: float,
    leverage: float = 1.0,
    emotion_tag: str | None = None,
) -> tuple[dict | None, str | None]:
    """Sanal BIST işlemi; başarılıysa (kayıt, None), değilse (None, hata kodu)."""
    if symbol not in market:
        return None, 'unknown_symbol'
    if quantity <= 0:
        return None, 'invalid_quantity'

    price = market[symbol]['price']
    trade_value = quantity * price
    required_margin = trade_value / leverage
    holdings = portfolio['holdings']
    asset_class = str(market[symbol].get('asset_class') or 'equity')
    exchange = str(market[symbol].get('exchange') or 'BIST')
    current_holding = holdings.get(symbol, {'quantity': 0.0, 'average_cost': price, 'margin_used': 0.0, 'leverage': leverage, 'asset_class': asset_class, 'exchange': exchange})

    if side == 'BUY':
        if portfolio['cash'] < required_margin:
            return None, 'insufficient_cash'

        total_quantity = current_holding['quantity'] + quantity
        blended_cost = (
            current_holding['quantity'] * current_holding['average_cost'] + quantity * price
        ) / total_quantity
        total_margin = current_holding.get('margin_used', 0.0) + required_margin

        holdings[symbol] = {
            'quantity': total_quantity,
            'average_cost': blended_cost,
            'margin_used': total_margin,
            'leverage': leverage,
            'asset_class': asset_class,
            'exchange': exchange,
        }
        portfolio['cash'] -= required_margin
    else:
        if current_holding['quantity'] < quantity:
            return None, 'insufficient_holdings'

        # PNL calculation on full size
        pnl = (price - current_holding['average_cost']) * quantity
        margin_freed = current_holding.get('margin_used', 0.0) * (quantity / current_holding['quantity']) if current_holding['quantity'] > 0 else 0

        remaining_quantity = current_holding['quantity'] - quantity
        if remaining_quantity == 0:
            holdings.pop(symbol, None)
        else:
            holdings[symbol] = {
                'quantity': remaining_quantity,
                'average_cost': current_holding['average_cost'],
                'margin_used': current_holding.get('margin_used', 0.0) - margin_freed,
                'leverage': current_holding.get('leverage', 1.0),
                'asset_class': current_holding.get('asset_class', asset_class),
                'exchange': current_holding.get('exchange', exchange),
            }
        portfolio['cash'] += (margin_freed + pnl)

    tag = emotion_tag if emotion_tag is not None else detect_emotion_tag(side, symbol, quantity)
    now_ts = _bist_execution_datetime_now()
    trade_ts = _bist_execution_datetime_now()
    record = {
        'id': portfolio['next_trade_id'],
        'symbol': symbol,
        'side': side,
        'quantity': quantity,
        'leverage': leverage,
        'asset_class': asset_class,
        'exchange': exchange,
        'price': price,
        'timestamp': now_ts.strftime('%d.%m.%Y %H:%M'),
        'timestamp_iso': now_ts.astimezone(timezone.utc).isoformat(),
        'emotion_tag': tag,
    }
    if side == 'SELL':
        record['realizedPnl'] = round(pnl, 2)
    portfolio['trades'].insert(0, record)
    portfolio['next_trade_id'] += 1

    pv = portfolio_total_value(portfolio)
    history = portfolio.setdefault('portfolio_history', [])
    history.append({'date': _now_iso(), 'value': round(pv, 2)})
    if len(history) > 500:
        portfolio['portfolio_history'] = history[-500:]

    return record, None


@app.get('/health')
def health() -> dict[str, str]:
    return {'status': 'ok', 'service': 'BISTMind AI API'}


@app.get('/api/system')
def system_status() -> dict:
    return {
        'gemini': get_gemini_status(),
        'firebase': get_firebase_status(),
    }


def _compute_ai_agent_totals() -> tuple[float, float, float]:
    portfolio_value = float(ai_agent_state['cash'])
    for symbol, position in ai_agent_state['holdings'].items():
        if symbol not in market:
            continue
        price = market[symbol]['price']
        portfolio_value += position['quantity'] * price
    pnl = portfolio_value - INITIAL_CASH
    ret_pct = (portfolio_value - INITIAL_CASH) / INITIAL_CASH * 100 if INITIAL_CASH else 0.0
    return portfolio_value, pnl, ret_pct


def build_ai_coach_view() -> dict[str, Any]:
    holdings_out: list[dict[str, Any]] = []
    portfolio_value = float(ai_agent_state['cash'])

    for symbol, position in ai_agent_state['holdings'].items():
        if symbol not in market:
            continue
        price = market[symbol]['price']
        value = position['quantity'] * price
        pnl = (price - position['average_cost']) * position['quantity']
        portfolio_value += value
        holdings_out.append(
            {
                'symbol': symbol,
                'quantity': position['quantity'],
                'average_cost': round(position['average_cost'], 2),
                'current_price': price,
                'value': round(value, 2),
                'pnl': round(pnl, 2),
            }
        )
        holdings_out[-1]['asset_class'] = position.get('asset_class', market[symbol].get('asset_class', 'equity'))
        holdings_out[-1]['exchange'] = position.get('exchange', market[symbol].get('exchange', 'BIST'))

    holdings_out.sort(key=lambda item: item['value'], reverse=True)
    _, pnl, ret_pct = _compute_ai_agent_totals()

    return {
        'holdings': holdings_out,
        'trades': list(ai_agent_state['trades'])[:12],
        'cash': round(float(ai_agent_state['cash']), 2),
        'portfolioValue': round(portfolio_value, 2),
        'pnl': round(pnl, 2),
        'returnPct': round(ret_pct, 2),
        'lastAnalysis': ai_agent_state.get('last_analysis') or '',
        'lastPlanSource': ai_agent_state.get('last_plan_source') or 'demo',
        'integrations': {'gemini': get_gemini_status()},
        'disclaimer': 'Simülasyondur; gerçek yatırım tavsiyesi değildir.',
    }


@app.get('/api/ai-coach')
def get_ai_coach_portfolio() -> dict[str, Any]:
    return build_ai_coach_view()


def _ai_allowed_symbols() -> list[str]:
    preferred = [s for s in BIST30_LIKE if s in market]
    global_assets = [s for s in market.keys() if s.startswith('CRYPTO:') or s.startswith('CMD:') or market[s].get('exchange') == 'NASDAQ']
    rest = sorted(s for s in market.keys() if s not in preferred and s not in global_assets)
    combined = preferred + global_assets[:20] + rest
    return combined[:150]


def perform_ai_coach_trading_step() -> dict[str, Any]:
    """Gemini / kural tabanlı sanal işlemler; `ai_agent_state` güncellenir."""
    allowed = _ai_allowed_symbols()
    market_slice = [
        {
            'symbol': sym,
            'price': market[sym]['price'],
            'changePct': market[sym].get('change_pct'),
            'sector': market[sym]['sector'],
        }
        for sym in allowed
    ]
    holdings_payload = {
        sym: {
            'quantity': pos['quantity'],
            'averageCost': round(pos['average_cost'], 2),
        }
        for sym, pos in ai_agent_state['holdings'].items()
    }

    plan = build_ai_agent_trading_plan(
        {
            'allowedSymbols': allowed,
            'market': market_slice,
            'cash': float(ai_agent_state['cash']),
            'holdings': holdings_payload,
        }
    )

    ai_agent_state['last_analysis'] = str(plan.get('analysis') or '')
    ai_agent_state['last_plan_source'] = str(plan.get('source') or 'rules')

    executed: list[dict[str, Any]] = []
    skipped: list[dict[str, Any]] = []

    for action in plan.get('actions') or []:
        if not isinstance(action, dict):
            continue
        sym = str(action.get('symbol', '')).upper()
        side = str(action.get('side', '')).upper()
        try:
            qty = int(action.get('quantity', 0))
        except (TypeError, ValueError):
            skipped.append({'symbol': sym, 'reason': 'invalid_quantity'})
            continue
        if side not in ('BUY', 'SELL'):
            skipped.append({'symbol': sym, 'reason': 'invalid_side'})
            continue
        if qty < 1 or qty > 5000:
            skipped.append({'symbol': sym, 'reason': 'quantity_out_of_range'})
            continue

        note = str(action.get('note', '')).strip()
        reasoning = str(action.get('reasoning', '')).strip()
        tag_text = reasoning if reasoning else note
        tag = f'AI: {tag_text}' if tag_text else 'AI kararı'
        record, err = _try_apply_bist_trade(ai_agent_state, sym, side, qty, emotion_tag=tag)
        if record:
            record['reasoning'] = reasoning
            executed.append(record)
        else:
            skipped.append({'symbol': sym, 'side': side, 'quantity': qty, 'reason': err or 'rejected'})

    view = build_ai_coach_view()
    view['step'] = {'executed': executed, 'skipped': skipped, 'plannedActions': len(plan.get('actions') or [])}
    return view


@app.post('/api/ai-coach/step')
def ai_coach_trading_step() -> dict[str, Any]:
    return perform_ai_coach_trading_step()

class ChatIn(BaseModel):
    message: str
    history: list[dict[str, str]] = []
    useAi: bool = False


def _build_user_coach_context(sid: str, sess: dict[str, Any]) -> dict[str, Any]:
    dashboard = build_dashboard(sess, sid)
    return {
        'sessionId': sid,
        'displayName': dashboard.get('displayName'),
        'profile': dashboard.get('profile'),
        'portfolioValue': dashboard.get('portfolioValue'),
        'cash': dashboard.get('cash'),
        'pnl': dashboard.get('pnl'),
        'holdings': dashboard.get('holdings', []),
        'trades': dashboard.get('trades', []),
        'tradeCount': len(sess['trades']),
        'metrics': {
            'riskScore': dashboard.get('coach', {}).get('riskScore', 50),
            'disciplineScore': dashboard.get('coach', {}).get('disciplineScore', 50),
            'diversificationScore': dashboard.get('coach', {}).get('diversificationScore', 50),
            'patienceScore': dashboard.get('coach', {}).get('patienceScore', 50),
        },
        'warnings': dashboard.get('coach', {}).get('warnings', []),
    }


@app.post('/api/ai-coach/analyze')
def ai_coach_manual_analysis(
    x_session_id: str | None = Header(None, alias='X-Session-Id'),
) -> dict[str, Any]:
    """Manual AI coach analysis. Dashboard reports stay rule-based by default."""
    sid, sess = get_session_portfolio(x_session_id)
    context = _build_user_coach_context(sid, sess)
    result = build_professional_coach_report(context, use_ai=True)
    result['disclaimer'] = get_appropriate_disclaimer(context)
    result['mode'] = 'ai' if result.get('aiEnabled') else 'rules'
    log_coach_interaction('manual_analysis', context, result)
    return result


@app.post('/api/ai-coach/analyze-symbol')
def ai_coach_symbol_analysis(
    body: dict = Body(...),
    x_session_id: str | None = Header(None, alias='X-Session-Id'),
) -> dict[str, Any]:
    """Return a short AI or rule-based insight for a single symbol."""
    symbol = str(body.get('symbol') or '').upper().strip()
    if not symbol:
        raise HTTPException(status_code=400, detail='symbol required')

    # Try direct lookup in market
    row = market.get(symbol)
    if not row:
        # Fallback: find a key that endswith the given symbol (handles CRYPTO:BTC etc.)
        found = next(((k, v) for k, v in market.items() if k.endswith(symbol)), None)
        if found:
            row = found[1]

    if not row:
        raise HTTPException(status_code=404, detail='symbol not found')

    asset_class = row.get('asset_class') or row.get('exchange') or ''
    price = row.get('price') or row.get('price') or 0.0
    # support both naming conventions
    change_pct = row.get('changePct') if row.get('changePct') is not None else row.get('change_pct', 0.0)
    sector = row.get('sector') or ''

    insight = generate_symbol_insight(symbol, asset_class, price, change_pct, sector)
    insight['symbol'] = symbol
    return insight


class AcademyProgressIn(BaseModel):
    lessonId: str = Field(min_length=2, max_length=80)
    completed: bool = True


@app.post('/api/ai-coach/chat')
def ai_coach_chat(
    body: ChatIn,
    x_session_id: str | None = Header(None, alias='X-Session-Id'),
) -> dict[str, Any]:
    """Profesyonel koç sohbeti - davranışsal finans ve risk yönetimi."""
    try:
        sid, sess = get_session_portfolio(x_session_id)
        message = body.message.strip()
        if not message:
            raise HTTPException(status_code=400, detail='Mesaj boş olamaz')

        # Dashboard'dan bağlam al
        context = _build_user_coach_context(sid, sess)
        history = [item for item in body.history if isinstance(item, dict)]
        result = chat_with_coach(context, message, history, use_ai=body.useAi)
        log_coach_interaction('chat', context, result)
        return result
        
        # Koç bağlamını hazırla
        holdings_list = dashboard.get('holdings', [])
        context = {
            'sessionId': sid,
            'displayName': dashboard.get('displayName'),
            'profile': dashboard.get('profile'),
            'portfolioValue': dashboard.get('portfolioValue'),
            'cash': dashboard.get('cash'),
            'pnl': dashboard.get('pnl'),
            'holdings': holdings_list,
            'trades': dashboard.get('trades', []),
            'tradeCount': len(sess['trades']),
            'metrics': {
                'riskScore': dashboard.get('coach', {}).get('riskScore', 50),
                'disciplineScore': dashboard.get('coach', {}).get('disciplineScore', 50),
                'diversificationScore': dashboard.get('coach', {}).get('diversificationScore', 50),
                'patienceScore': dashboard.get('coach', {}).get('patienceScore', 50),
            },
            'warnings': dashboard.get('coach', {}).get('warnings', []),
        }

        # Sohbet geçmişini temizle
        history = [item for item in body.history if isinstance(item, dict)]
        
        # Koç yanıtı al
        result = chat_with_coach(context, message, history)
        
        # Log etkileşimi
        log_coach_interaction('chat', context, result)
        
        return result
    except Exception as e:
        logger.error(f"Coach chat error: {e}")
        raise HTTPException(status_code=500, detail="Koç sistemi hatası")


@app.post('/api/trades')
def create_trade(trade: TradeIn, x_session_id: str | None = Header(None, alias='X-Session-Id')) -> dict:
    sid, sess = get_session_portfolio(x_session_id)
    symbol = trade.symbol.upper()
    if symbol in market:
        if trade.leverage != 1.0:
            raise HTTPException(status_code=400, detail='Spot islemlerde kaldirac kullanilamaz. Kaldirac etkisi icin VIOP sozlesmeleri kullanilir.')
    record, err = _try_apply_bist_trade(sess, symbol, trade.side, trade.quantity, trade.leverage)
    if err == 'unknown_symbol':
        raise HTTPException(status_code=404, detail='Bilinmeyen sembol')
    if err == 'invalid_quantity':
        raise HTTPException(status_code=400, detail='Geçersiz miktar')
    if err == 'insufficient_cash':
        raise HTTPException(status_code=400, detail='Yeterli sanal bakiye yok')
    if err == 'insufficient_holdings':
        raise HTTPException(status_code=400, detail='Satmak için yeterli pozisyon yok')
    assert record is not None

    dashboard = build_dashboard(sess, sid)
    persist_trade_snapshot(record, dashboard)

    return dashboard


@app.get('/api/dashboard')
def dashboard(x_session_id: str | None = Header(None, alias='X-Session-Id')) -> dict:
    sid, sess = get_session_portfolio(x_session_id)
    return build_dashboard(sess, sid)


@app.get('/api/academy/progress')
def academy_progress(x_session_id: str | None = Header(None, alias='X-Session-Id')) -> dict[str, Any]:
    sid, sess = get_session_portfolio(x_session_id)
    completed = sorted(str(item) for item in sess.setdefault('academy_progress', []) if item)
    return {
        'sessionId': sid,
        'completedLessonIds': completed,
        'completedCount': len(completed),
    }


@app.post('/api/academy/progress')
def update_academy_progress(
    body: AcademyProgressIn,
    x_session_id: str | None = Header(None, alias='X-Session-Id'),
) -> dict[str, Any]:
    sid, sess = get_session_portfolio(x_session_id)
    completed = set(str(item) for item in sess.setdefault('academy_progress', []) if item)
    lesson_id = body.lessonId.strip()
    if body.completed:
        completed.add(lesson_id)
    else:
        completed.discard(lesson_id)
    sess['academy_progress'] = sorted(completed)
    return {
        'sessionId': sid,
        'completedLessonIds': sess['academy_progress'],
        'completedCount': len(sess['academy_progress']),
    }


@app.post('/api/market/snapshot')
def api_save_market_snapshot() -> dict:
    """Save current market snapshot to local storage (or DB if configured)."""
    ok = save_snapshot(market)
    return {'saved': bool(ok)}


@app.get('/api/market/changes')
def api_market_changes(period: int = 7) -> dict:
    """Return change summaries for given period in days (default 7)."""
    changes = get_change(period)
    return {'periodDays': period, 'changes': changes}


@app.get('/api/market/snapshots')
def api_list_snapshots(limit: int = 100) -> dict:
    snaps = list_snapshots(limit)
    return {'count': len(snaps), 'snapshots': snaps}

class AiTutorialIn(BaseModel):
    assetClass: str
    leverage: float

@app.post('/api/ai-tutorial')
def get_ai_tutorial(body: AiTutorialIn) -> dict[str, str]:
    return generate_transaction_tutorial(body.assetClass, body.leverage)

@app.get('/api/ai/status')
def ai_status() -> dict[str, Any]:
    return {'aiEnabled': bool(settings.gemini_api_key), 'model': settings.gemini_model}

@app.get('/api/ai/test')
def ai_test() -> dict[str, Any]:
    """Gemini bağlantısını test eder ve detaylı durum raporu döndürür."""
    result: dict[str, Any] = {
        'apiKeyConfigured': bool(settings.gemini_api_key),
        'apiKeyPrefix': settings.gemini_api_key[:6] + '...' if settings.gemini_api_key else None,
        'model': settings.gemini_model,
        'packageInstalled': False,
        'testCallSucceeded': False,
        'error': None,
    }
    try:
        import google.generativeai as genai
        result['packageInstalled'] = True
        result['packageVersion'] = getattr(genai, '__version__', 'unknown')
    except ImportError as e:
        result['error'] = f'google-generativeai paketi kurulu değil: {e}'
        return result

    try:
        genai.configure(api_key=settings.gemini_api_key)
        model = genai.GenerativeModel(settings.gemini_model)
        response = model.generate_content('1+1 kaç eder? Kısa cevap ver.')
        text = getattr(response, 'text', '') or ''
        result['testCallSucceeded'] = bool(text.strip())
        result['testResponse'] = text.strip()[:200] if text.strip() else 'boş yanıt'
        if not text.strip():
            result['error'] = 'Gemini boş yanıt döndürdü'
    except Exception as e:
        result['error'] = f'Gemini çağrısı başarısız: {e}'
        result['errorType'] = type(e).__name__

    return result

@app.get('/api/ai/insight/{symbol}')
def get_symbol_insight(symbol: str) -> dict[str, Any]:
    if symbol not in market:
        raise HTTPException(status_code=404, detail="Symbol not found")
    
    asset = market[symbol]
    return generate_symbol_insight(
        symbol=symbol,
        asset_class=asset.get('asset_class', 'equity'),
        price=asset.get('price', 0),
        change_pct=asset.get('change_pct', 0) or 0,
        sector=asset.get('sector', '')
    )


@app.get('/api/suitability/questions')
def suitability_questions() -> list[dict[str, Any]]:
    """SPK uyumlu yatırımcı uygunluk testi sorularını döndürür."""
    return get_suitability_questions()


class SuitabilitySubmitIn(BaseModel):
    answers: dict[str, str]


@app.post('/api/suitability/submit')
def suitability_submit(body: SuitabilitySubmitIn, x_session_id: str | None = Header(None, alias='X-Session-Id')) -> dict[str, Any]:
    """Yatırımcı uygunluk testi cevaplarını değerlendirir."""
    sid = resolve_session_id(x_session_id)
    result = evaluate_suitability(body.answers)
    result['sessionId'] = sid
    sess = portfolio_sessions.get(sid)
    if sess is not None:
        sess['suitability'] = result
    return result


@app.post('/api/auth/register')
def auth_register(body: AuthRegisterIn) -> dict[str, Any]:
    try:
        user = register_user(body.email, body.password, body.displayName)
        sid = 'user:' + user['email'][:64]
        if sid not in portfolio_sessions:
            portfolio_sessions[sid] = copy.deepcopy(_blank_portfolio())
        session_display_names[sid] = user['display_name'][:32]
        return {'ok': True, 'user': user}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post('/api/auth/login')
def auth_login(body: AuthLoginIn) -> dict[str, Any]:
    token = login_user(body.email, body.password)
    if not token:
        raise HTTPException(status_code=401, detail='Email veya şifre hatalı')
    user = get_user_by_token(token)
    return {'ok': True, 'token': token, 'user': user}

@app.post('/api/auth/logout')
def auth_logout(x_auth_token: str | None = Header(None, alias='X-Auth-Token')) -> dict[str, str]:
    if x_auth_token:
        logout_user(x_auth_token)
    return {'ok': 'true'}

@app.get('/api/auth/me')
def auth_me(x_auth_token: str | None = Header(None, alias='X-Auth-Token')) -> dict[str, Any]:
    if not x_auth_token:
        raise HTTPException(status_code=401, detail='Token gerekli')
    user = get_user_by_token(x_auth_token)
    if not user:
        raise HTTPException(status_code=401, detail='Geçersiz token')
    return {'ok': True, 'user': user}

@app.post('/api/session/display-name')
def set_session_display_name(
    body: SessionDisplayIn,
    x_session_id: str | None = Header(None, alias='X-Session-Id'),
    x_firebase_uid: str | None = Header(None, alias='X-Firebase-UID'),
    x_auth_token: str | None = Header(None, alias='X-Auth-Token'),
) -> dict[str, str]:
    # Resolve session ID: auth token > firebase uid > session id > demo
    if x_auth_token:
        auth_user = get_user_by_token(x_auth_token)
        if auth_user:
            sid = 'user:' + auth_user['email'][:64]
        else:
            sid = resolve_session_id(x_session_id)
    elif x_firebase_uid:
        sid = x_firebase_uid[:96]
    else:
        sid = resolve_session_id(x_session_id)
    
    if sid not in portfolio_sessions:
        portfolio_sessions[sid] = copy.deepcopy(_blank_portfolio())
    sess = portfolio_sessions[sid]
    
    name = body.displayName.strip()
    if len(name) < 2:
        raise HTTPException(status_code=400, detail='İsim çok kısa')
    session_display_names[sid] = name[:32]
    
    if body.initialCash is not None and body.initialCash > 0:
        sess['initial_cash'] = body.initialCash
        sess['cash'] = body.initialCash
        sess['holdings'] = {}
        sess['trades'] = []
        sess['next_trade_id'] = 1
        sess['portfolio_series'] = [{'date': datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M'), 'value': body.initialCash}]
        
    return {'sessionId': sid, 'displayName': session_display_names[sid]}

@app.get('/api/rates')
def api_rates() -> dict[str, Any]:
    rates = get_rates()
    return {'ok': True, 'rates': rates, 'rateChanges24h': get_rate_changes_24h(), 'base': 'USD'}

@app.get('/api/leaderboard')
def get_leaderboard(
    x_session_id: str | None = Header(None, alias='X-Session-Id'),
    period: str = Query(default='all', regex='^(all|daily|weekly|monthly)$'),
) -> dict[str, Any]:
    _ensure_registered_user_sessions()
    sid, sess = get_session_portfolio(x_session_id)
    pv = portfolio_total_value(sess)
    init_cash = sess.get('initial_cash', INITIAL_CASH)
    user_ret = (pv - init_cash) / init_cash * 100 if init_cash else 0.0
    trades = sess['trades']
    period_trades = _filter_trades_by_period(trades, period)
    buy_c = sum(1 for t in period_trades if t['side'] == 'BUY')
    sell_c = sum(1 for t in period_trades if t['side'] == 'SELL')
    disc = max(35, 90 - buy_c * 2 - sell_c + (8 if sess['holdings'] else 0))
    rows = build_leaderboard_rows(sid, user_ret, disc, session_display_names.get(sid), period)
    return {'entries': rows, 'symbolCount': len(market), 'marketMode': (market_meta or {}).get('mode', '')}


def _holding_rows_from_positions(positions: dict[str, Any], trades: list[dict] | None = None) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    trade_map: dict[str, str | None] = {}
    if trades:
        for t in trades:
            sym = t.get('symbol', '')
            if sym and sym not in trade_map and t.get('side') == 'BUY':
                trade_map[sym] = t.get('timestamp')

    total_value = sum(
        int(pos.get('quantity') or 0) * float(market[sym]['price'])
        for sym, pos in positions.items()
        if sym in market and int(pos.get('quantity') or 0) > 0
    ) or 1

    for sym, pos in positions.items():
        if sym not in market:
            continue
        quantity = int(pos.get('quantity') or 0)
        if quantity <= 0:
            continue
        avg = float(pos.get('average_cost') or market[sym]['price'])
        px = float(market[sym]['price'])
        value = round(quantity * px, 2)
        pnl = round((px - avg) * quantity, 2)
        pnl_pct = round((pnl / (avg * quantity)) * 100, 2) if avg * quantity else 0.0
        weight = round((value / total_value) * 100, 2)
        out.append(
            {
                'symbol': sym,
                'quantity': quantity,
                'average_cost': round(avg, 2),
                'current_price': round(px, 2),
                'value': value,
                'pnl': pnl,
                'pnl_pct': pnl_pct,
                'weight_pct': weight,
                'entry_time': trade_map.get(sym),
                'exchange': market[sym].get('exchange', 'BIST'),
                'asset_class': market[sym].get('asset_class', 'equity'),
                'sector': market[sym].get('sector', ''),
            }
        )
    out.sort(key=lambda x: x['value'], reverse=True)
    return out


def _mock_bot_holdings(name: str) -> list[dict[str, Any]]:
    base_symbols = [s for s in ['ASELS', 'GARAN', 'KCHOL', 'AAPL', 'MSFT', 'NVDA', 'THYAO'] if s in market]
    if not base_symbols:
        return []
    shift = abs(hash(name)) % len(base_symbols)
    selected = (base_symbols[shift:] + base_symbols[:shift])[:3]
    holdings: dict[str, Any] = {}
    for idx, sym in enumerate(selected, start=1):
        px = float(market[sym]['price'])
        qty = 20 + ((abs(hash(name + sym)) % 25) * idx)
        avg = px * (0.9 + (idx * 0.03))
        holdings[sym] = {'quantity': qty, 'average_cost': round(avg, 2)}
    return _holding_rows_from_positions(holdings)

def _mock_bot_trades(name: str) -> list[dict[str, Any]]:
    # Generate some plausible recent trades
    base_symbols = [s for s in ['ASELS', 'GARAN', 'KCHOL', 'AAPL', 'MSFT', 'NVDA', 'THYAO'] if s in market]
    if not base_symbols:
        return []
    trades = []
    import random
    seed = abs(hash(name))
    rng = random.Random(seed)
    
    for i in range(12):
        sym = rng.choice(base_symbols)
        side = rng.choice(['BUY', 'SELL'])
        qty = rng.randint(10, 150)
        px = market[sym]['price']
        price = round(px * rng.uniform(0.98, 1.02), 2)
        trade_ts = _bist_session_datetime(days_back=i // 3, slot_seed=seed + i * 37)
        trades.append({
            'id': 1000 - i,
            'symbol': sym,
            'side': side,
            'quantity': qty,
            'price': price,
            'timestamp': trade_ts.strftime('%d.%m.%Y %H:%M'),
            'timestamp_iso': trade_ts.astimezone(timezone.utc).isoformat(),
            'emotion_tag': 'Algoritmik İşlem'
        })
    trades.sort(key=lambda row: row.get('timestamp_iso', ''), reverse=True)
    return trades

def _model_portfolio_by_name(name: str) -> dict[str, Any] | None:
    normalized = name.strip().lower()
    return next((p for p in _MODEL_PORTFOLIOS if p['name'].lower() == normalized), None)


def _model_portfolio_holdings(model: dict[str, Any]) -> list[dict[str, Any]]:
    investable = [(sym, weight) for sym, weight in zip(model['symbols'], model['weights']) if sym in market]
    if not investable:
        return []
    total_weight = sum(float(w) for _, w in investable) or 1.0
    holdings: dict[str, Any] = {}
    for sym, weight in investable:
        px = float(market[sym]['price'])
        target_value = INITIAL_CASH * (float(weight) / total_weight)
        qty = max(1, int(target_value / px)) if px > 0 else 0
        avg = px * (0.94 + ((abs(hash(model['name'] + sym)) % 10) / 100))
        holdings[sym] = {'quantity': qty, 'average_cost': round(avg, 2)}
    return _holding_rows_from_positions(holdings)


def _model_portfolio_trades(model: dict[str, Any]) -> list[dict[str, Any]]:
    trades: list[dict[str, Any]] = []
    for idx, h in enumerate(_model_portfolio_holdings(model), start=1):
        buy_ts = _bist_session_datetime(days_back=idx * 5, slot_seed=abs(hash(model['name'] + h['symbol'])))
        trades.append({
            'id': 8000 + idx,
            'symbol': h['symbol'],
            'side': 'BUY',
            'quantity': h['quantity'],
            'price': h['average_cost'],
            'timestamp': buy_ts.strftime('%d.%m.%Y %H:%M'),
            'timestamp_iso': buy_ts.astimezone(timezone.utc).isoformat(),
            'emotion_tag': f"{model['provider']} model portfoy girisi",
        })
        if idx % 2 == 0:
            sell_qty = max(1, int(h['quantity'] * 0.18))
            sell_price = round(float(h['current_price']) * 0.995, 2)
            sell_ts = _bist_session_datetime(days_back=idx, slot_seed=abs(hash(h['symbol'] + model['name'])) + idx * 19)
            trades.append({
                'id': 8100 + idx,
                'symbol': h['symbol'],
                'side': 'SELL',
                'quantity': sell_qty,
                'price': sell_price,
                'timestamp': sell_ts.strftime('%d.%m.%Y %H:%M'),
                'timestamp_iso': sell_ts.astimezone(timezone.utc).isoformat(),
                'emotion_tag': 'Model portfoy agirlik azaltimi',
                'realizedPnl': round((sell_price - float(h['average_cost'])) * sell_qty, 2),
            })
    trades.sort(key=lambda row: row.get('timestamp_iso', ''), reverse=True)
    return trades


def _model_portfolio_totals(model: dict[str, Any]) -> tuple[float, float, float]:
    holdings = _model_portfolio_holdings(model)
    invested = sum(float(h.get('value', 0)) for h in holdings)
    cash = max(0.0, INITIAL_CASH - sum(float(h.get('average_cost', 0)) * float(h.get('quantity', 0)) for h in holdings))
    pv = invested + cash
    pnl = pv - INITIAL_CASH
    ret = (pnl / INITIAL_CASH * 100) if INITIAL_CASH else 0.0
    return round(pv, 2), round(pnl, 2), round(ret, 2)

def _calculate_player_stats(trades: list[dict[str, Any]]) -> dict[str, Any]:
    if not trades:
        return {'total_trades': 0, 'buy_count': 0, 'sell_count': 0, 'favorite_symbol': '-'}
    
    buy_count = sum(1 for t in trades if t.get('side') == 'BUY')
    sell_count = len(trades) - buy_count
    
    from collections import Counter
    syms = [t.get('symbol') for t in trades if t.get('symbol')]
    fav = Counter(syms).most_common(1)[0][0] if syms else '-'
    
    return {
        'total_trades': len(trades),
        'buy_count': buy_count,
        'sell_count': sell_count,
        'favorite_symbol': fav
    }


def _compute_closed_positions(trades: list[dict]) -> list[dict[str, Any]]:
    buy_map: dict[str, list[dict]] = {}
    closed: list[dict[str, Any]] = []
    for t in trades:
        sym = t.get('symbol', '')
        side = t.get('side', '')
        if side == 'BUY':
            buy_map.setdefault(sym, []).append(t)
        elif side == 'SELL':
            buys = buy_map.get(sym, [])
            if buys:
                entry = buys.pop(0)
                qty = min(t.get('quantity', 0), entry.get('quantity', 0))
                pnl = t.get('realizedPnl', 0)
                closed.append({
                    'symbol': sym,
                    'buyPrice': entry.get('price', 0),
                    'sellPrice': t.get('price', 0),
                    'quantity': qty,
                    'realizedPnl': round(float(pnl), 2),
                    'buyTime': entry.get('timestamp', ''),
                    'sellTime': t.get('timestamp', ''),
                    'returnPct': round((float(t.get('price', 0)) - float(entry.get('price', 0))) / float(entry.get('price', 1)) * 100, 2),
                })
    return closed


def _compute_trade_stats(trades: list[dict], closed_positions: list[dict]) -> dict[str, Any]:
    buy_count = sum(1 for t in trades if t.get('side') == 'BUY')
    sell_count = sum(1 for t in trades if t.get('side') == 'SELL')
    syms = [t.get('symbol') for t in trades if t.get('symbol')]
    fav = Counter(syms).most_common(1)[0][0] if syms else '-'
    wins = [c for c in closed_positions if c.get('realizedPnl', 0) > 0]
    losses = [c for c in closed_positions if c.get('realizedPnl', 0) <= 0]
    total_realized = sum(c.get('realizedPnl', 0) for c in closed_positions)
    best = max(closed_positions, key=lambda c: c.get('realizedPnl', 0)) if closed_positions else None
    worst = min(closed_positions, key=lambda c: c.get('realizedPnl', 0)) if closed_positions else None
    return {
        'total_trades': len(trades),
        'buy_count': buy_count,
        'sell_count': sell_count,
        'favorite_symbol': fav,
        'win_count': len(wins),
        'loss_count': len(losses),
        'win_rate': round(len(wins) / (len(wins) + len(losses)) * 100, 1) if (wins or losses) else 0,
        'total_realized_pnl': round(total_realized, 2),
        'best_trade': best['symbol'] + ' ' + best['sellTime'][:5] + ' ₺' + str(best['realizedPnl']) if best else '-',
        'worst_trade': worst['symbol'] + ' ' + worst['sellTime'][:5] + ' ₺' + str(worst['realizedPnl']) if worst else '-',
    }


@app.get('/api/leaderboard/portfolio')
def get_leaderboard_portfolio(
    name: str = Query(..., min_length=2, max_length=64),
    kind: str | None = Query(default=None),
    x_session_id: str | None = Header(None, alias='X-Session-Id'),
) -> dict[str, Any]:
    _ensure_registered_user_sessions()
    sid, _ = get_session_portfolio(x_session_id)
    normalized_kind = (kind or '').strip().lower()

    if normalized_kind == 'ai' or name.strip().lower() == 'gemini ai':
        trades = list(ai_agent_state['trades'])[:100]
        holdings = _holding_rows_from_positions(ai_agent_state['holdings'], trades)
        closed = _compute_closed_positions(trades)
        stats = _compute_trade_stats(trades, closed)
        return {'name': 'Gemini AI', 'kind': 'ai', 'holdings': holdings, 'trades': trades, 'closedPositions': closed, 'stats': stats}

    for player_sid, sess in portfolio_sessions.items():
        player_name = session_display_names.get(player_sid, f'Misafir-{player_sid[:6]}')
        if player_name == name:
            trades = list(sess['trades'])[:100]
            holdings = _holding_rows_from_positions(sess['holdings'], trades)
            closed = _compute_closed_positions(trades)
            stats = _compute_trade_stats(trades, closed)
            return {
                'name': player_name,
                'kind': 'player',
                'isYou': player_sid == sid,
                'holdings': holdings,
                'trades': trades,
                'closedPositions': closed,
                'stats': stats,
            }

    if normalized_kind == 'bot' or name in _ARENA_BOT_NAMES:
        bot_trades = _mock_bot_trades(name)
        bot_holdings = _mock_bot_holdings(name)
        closed = _compute_closed_positions(bot_trades)
        stats = _compute_trade_stats(bot_trades, closed)
        return {'name': name, 'kind': 'bot', 'holdings': bot_holdings, 'trades': bot_trades, 'closedPositions': closed, 'stats': stats}

    model = _model_portfolio_by_name(name)
    if normalized_kind == 'model' or model:
        selected = model or _MODEL_PORTFOLIOS[0]
        model_trades = _model_portfolio_trades(selected)
        model_holdings = _model_portfolio_holdings(selected)
        closed = _compute_closed_positions(model_trades)
        stats = _compute_trade_stats(model_trades, closed)
        return {
            'name': selected['name'],
            'kind': 'model',
            'provider': selected['provider'],
            'theme': selected['theme'],
            'holdings': model_holdings,
            'trades': model_trades,
            'closedPositions': closed,
            'stats': stats,
        }

    return {'name': name, 'kind': normalized_kind or 'unknown', 'holdings': [], 'trades': [], 'closedPositions': [], 'stats': {}}


@app.get('/api/market/meta')
def market_meta_endpoint() -> dict[str, Any]:
    return dict(market_meta) if market_meta else {}
def get_market() -> list[dict]:
    # Enrich market with weekly/monthly when possible (may be slower)
    enriched = []
    for symbol, item in market.items():
        enriched.append(
            {
                'symbol': symbol,
                'name': item['name'],
                'exchange': item.get('exchange', 'BIST'),
                'asset_class': item.get('asset_class', 'equity'),
                'sector': item['sector'],
                'price': item['price'],
                'changePct': item.get('change_pct'),
            }
        )
    return enriched


@app.post('/api/market/refresh')
def refresh_market() -> dict[str, Any]:
    """BIST + NASDAQ sembollerini canlı veriyle günceller; eksikler demo ile tamamlanır."""
    global market, market_meta
    rows, meta = bootstrap_market_rows()
    us_rows, us_meta = fetch_nasdaq_rows()
    market.clear()
    market.update(rows)
    market.update(us_rows)
    extra_counts = _merge_additional_assets_into_market(market)
    market_meta = _with_market_update_meta({
        **meta,
        'bist': meta,
        'nasdaq': us_meta,
        'extras': extra_counts,
        'symbolCount': len(market),
        'liveQuotes': int(meta.get('liveQuotes', 0)) + int(us_meta.get('liveQuotes', 0)) + int(extra_counts.get('crypto', 0)) + int(extra_counts.get('commodities', 0)) + int(extra_counts.get('warrants', 0)) + int(extra_counts.get('funds', 0)),
    })
    return {'updated': len(market), **market_meta}


@app.get('/api/news')
def get_news() -> list[dict]:
    return get_market_news()


@app.get('/api/funds')
def get_funds(limit: int = 400) -> dict[str, Any]:
    """TEFAS yatırım fonları — günlük fiyat (tefas-client)."""
    lim = max(1, min(limit, 2000))
    rows, meta = fetch_yatirim_fonlari(limit=lim)
    return {'funds': rows, 'meta': meta}

@app.get('/api/warrants')
def api_get_warrants() -> dict[str, Any]:
    """Varant verileri."""
    return {'warrants': get_warrants()}

@app.get('/api/commodities')
def api_get_commodities() -> dict[str, Any]:
    """Emtia verileri."""
    return {'commodities': get_commodities()}


@app.get('/api/viop')
def api_get_viop(x_session_id: str | None = Header(None, alias='X-Session-Id')) -> dict[str, Any]:
    _, sess = get_session_portfolio(x_session_id)
    return _viop_view(sess)


@app.post('/api/viop/trades')
def api_create_viop_trade(trade: ViopTradeIn, x_session_id: str | None = Header(None, alias='X-Session-Id')) -> dict[str, Any]:
    _, sess = get_session_portfolio(x_session_id)
    contracts = _viop_contract_map()
    symbol = trade.symbol.upper()
    spec = contracts.get(symbol)
    if not spec:
        raise HTTPException(status_code=404, detail='Bilinmeyen VIOP sözleşmesi')

    positions = sess.setdefault('viop_positions', {})
    trades = sess.setdefault('viop_trades', [])
    price = float(spec['quote'])
    multiplier = float(spec['multiplier'])
    margin_per_contract = float(spec['initialMargin'])
    pos = positions.get(symbol)

    if trade.side in {'LONG', 'SHORT'}:
        required_margin = margin_per_contract * trade.contracts
        if float(sess['cash']) < required_margin:
            raise HTTPException(status_code=400, detail='VIOP için yeterli sanal bakiye (teminat) yok')
        if pos and pos.get('side') != trade.side:
            raise HTTPException(status_code=400, detail='Close opposite VIOP position before opening the other side')
        current_qty = int(pos.get('contracts') or 0) if pos else 0
        current_entry = float(pos.get('entry_price') or price) if pos else price
        new_qty = current_qty + trade.contracts
        blended = ((current_qty * current_entry) + (trade.contracts * price)) / new_qty
        positions[symbol] = {
            'side': trade.side,
            'contracts': new_qty,
            'entry_price': blended,
            'margin_used': float(pos.get('margin_used') or 0) + required_margin if pos else required_margin,
        }
        sess['cash'] = float(sess['cash']) - required_margin
        realized = 0.0
    else:
        if not pos or int(pos.get('contracts') or 0) < trade.contracts:
            raise HTTPException(status_code=400, detail='Kapanacak yeterli VIOP kontratı yok')
        qty = int(pos.get('contracts') or 0)
        side = str(pos.get('side') or 'LONG')
        direction = 1 if side == 'LONG' else -1
        entry = float(pos.get('entry_price') or price)
        realized = (price - entry) * multiplier * trade.contracts * direction
        margin_freed = float(pos.get('margin_used') or 0) * (trade.contracts / qty)
        remaining = qty - trade.contracts
        if remaining <= 0:
            positions.pop(symbol, None)
        else:
            positions[symbol] = {
                **pos,
                'contracts': remaining,
                'margin_used': float(pos.get('margin_used') or 0) - margin_freed,
            }
        sess['cash'] = float(sess['cash']) + margin_freed + realized

    record = {
        'id': sess.get('next_viop_trade_id', 1),
        'symbol': symbol,
        'side': trade.side,
        'contracts': trade.contracts,
        'price': round(price, 2),
        'margin': round(margin_per_contract * trade.contracts, 2),
        'realizedPnl': round(realized, 2),
        'timestamp': trade_ts.strftime('%d.%m.%Y %H:%M'),
        'timestamp_iso': trade_ts.astimezone(timezone.utc).isoformat(),
    }
    trades.insert(0, record)
    sess['next_viop_trade_id'] = int(sess.get('next_viop_trade_id', 1)) + 1
    return _viop_view(sess)

@app.get('/api/market/{symbol}/stats')
def market_symbol_stats(symbol: str) -> dict:
    """Return enriched stats for a single BIST symbol: daily/weekly/monthly changes and recent history.
    """
    symbol = symbol.upper()
    if symbol not in market:
        raise HTTPException(status_code=404, detail='BIST sembolü bulunamadı')
    # lazy import to avoid circular cost
    from .services.bist import compute_period_changes, get_price_history

    stats = compute_period_changes(symbol)
    history = get_price_history(symbol, range='1mo', interval='1d')
    return {
        'symbol': symbol,
        'name': market[symbol]['name'],
        'price': market[symbol]['price'],
        'daily_change_pct': stats.get('daily'),
        'weekly_change_pct': stats.get('weekly'),
        'monthly_change_pct': stats.get('monthly'),
        'history_1m': history,
        'high': market[symbol].get('high'),
        'low': market[symbol].get('low'),
        'open': market[symbol].get('open'),
        'volume_label': market[symbol].get('volume_label'),
        'bid': market[symbol].get('bid'),
        'ask': market[symbol].get('ask'),
    }


def _profit_amount(init_cash: float, portfolio_value: float) -> float:
    return round(portfolio_value - init_cash, 2)

def build_leaderboard_rows(
    session_id: str,
    user_return_pct: float,
    user_discipline: int,
    display_name: str | None,
    period: str = 'all',
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    ai_pv, ai_pnl, ai_ret = _compute_ai_agent_totals()
    ai_init = ai_pv - ai_pnl
    ai_period_trades = _filter_trades_by_period(ai_agent_state['trades'], period)
    ai_period_pnl = sum(float(t.get('realizedPnl', 0)) for t in ai_period_trades if t.get('side') == 'SELL')
    rows.append(
        {
            'rank': 0,
            'name': 'Gemini AI',
            'returnPct': round(ai_ret, 1),
            'profitAmount': _profit_amount(ai_init, ai_pv),
            'portfolioValue': round(ai_pv, 2),
            'disciplineScore': 89,
            'badge': 'AI simülasyonu',
            'kind': 'ai',
            'isYou': False,
            'portfolio': [sym for sym in ai_agent_state['holdings'].keys()] if ai_agent_state['holdings'] else ['THYAO', 'TUPRS'],
            'periodPnl': round(ai_period_pnl, 2),
            'periodTradeCount': len(ai_period_trades),
        }
    )
    now_w = datetime.now(timezone.utc)
    week = now_w.isocalendar()[1]
    day_of_month = now_w.day
    for bot in _ARENA_BOT_NAMES:
        if period == 'daily':
            period_seed = hash(bot + str(now_w.date())) % 800
            badge = 'Bugünün kazananı'
        elif period == 'weekly':
            period_seed = hash(bot + str(week)) % 2800
            badge = 'Haftanın kazananı'
        elif period == 'monthly':
            period_seed = hash(bot + str(now_w.month) + str(now_w.year)) % 4000
            badge = 'Ayın kazananı'
        else:
            period_seed = hash(bot + str(week)) % 2800
            badge = 'Arena (simüle)'
        rp = round((period_seed / 100) - 8, 1)
        d = 68 + (abs(hash(bot)) % 28)
        init_bot = 100000
        pv_bot = init_bot * (1 + rp / 100)
        rows.append(
            {
                'rank': 0,
                'name': bot,
                'returnPct': rp,
                'profitAmount': _profit_amount(init_bot, pv_bot),
                'portfolioValue': round(pv_bot, 2),
                'disciplineScore': d,
                'badge': badge,
                'kind': 'bot',
                'isYou': False,
                'portfolio': ['ASELS', 'GARAN', 'KCHOL'] if d > 80 else ['EREGL', 'SISE'],
                'periodPnl': round(rp * 1000, 2),
                'periodTradeCount': abs(hash(bot + period)) % 15 + 3,
            }
        )

    for model in _MODEL_PORTFOLIOS:
        model_pv, model_pnl, model_ret = _model_portfolio_totals(model)
        if period == 'daily':
            period_shift = (abs(hash(model['name'] + str(now_w.date()))) % 140) / 100
            rp = round(model_ret / 18 + period_shift - 0.35, 1)
            badge = f"{model['provider']} gunluk model"
        elif period == 'weekly':
            period_shift = (abs(hash(model['name'] + str(week))) % 260) / 100
            rp = round(model_ret / 7 + period_shift - 0.75, 1)
            badge = f"{model['provider']} haftalik model"
        elif period == 'monthly':
            period_shift = (abs(hash(model['name'] + str(now_w.month))) % 420) / 100
            rp = round(model_ret / 3 + period_shift - 1.2, 1)
            badge = f"{model['provider']} aylik model"
        else:
            rp = round(model_ret, 1)
            badge = f"{model['provider']} model portfoyu"
        rows.append(
            {
                'rank': 0,
                'name': model['name'],
                'returnPct': rp,
                'profitAmount': round(INITIAL_CASH * rp / 100, 2) if period != 'all' else model_pnl,
                'portfolioValue': model_pv,
                'disciplineScore': model['discipline'],
                'badge': badge,
                'kind': 'model',
                'isYou': False,
                'portfolio': [sym for sym in model['symbols'] if sym in market],
                'periodPnl': round(INITIAL_CASH * rp / 100, 2),
                'periodTradeCount': len([sym for sym in model['symbols'] if sym in market]),
            }
        )

    for sid, sess in portfolio_sessions.items():
        pv = portfolio_total_value(sess)
        init_c = sess.get('initial_cash', INITIAL_CASH)
        period_trades = _filter_trades_by_period(sess.get('trades', []), period)
        period_realized = sum(float(t.get('realizedPnl', 0)) for t in period_trades if t.get('side') == 'SELL')
        if period == 'all':
            rp = (pv - init_c) / init_c * 100 if init_c else 0.0
        else:
            period_pnl_total = period_realized
            for sym, pos in sess.get('holdings', {}).items():
                if sym in market:
                    buy_in_period = [t for t in period_trades if t.get('symbol') == sym and t.get('side') == 'BUY']
                    if buy_in_period:
                        avg_entry = sum(t['price'] * t['quantity'] for t in buy_in_period) / sum(t['quantity'] for t in buy_in_period)
                        period_pnl_total += (market[sym]['price'] - avg_entry) * pos['quantity'] * (min(len(buy_in_period), 1))
            rp = (pv + period_pnl_total - init_c) / init_c * 100 if init_c else 0.0
            rp = round(max(rp, -99.9), 1)
        nm = session_display_names.get(sid, f'Misafir-{sid[:6]}')
        t_count = len(sess['trades'])
        d_quick = max(35, 88 - t_count * 2 + (8 if sess['holdings'] else 0))
        rows.append(
            {
                'rank': 0,
                'name': nm,
                'returnPct': round(rp, 1),
                'profitAmount': _profit_amount(init_c, pv),
                'portfolioValue': round(pv, 2),
                'disciplineScore': d_quick,
                'badge': 'Aktif oturum',
                'kind': 'player',
                'isYou': sid == session_id,
                'portfolio': list(sess['holdings'].keys()),
                'periodPnl': round(period_realized, 2),
                'periodTradeCount': len(period_trades),
            }
        )

    you_label = (display_name or 'Sen').strip()[:32] or 'Sen'
    if not any(r.get('isYou') for r in rows):
        init_c = portfolio_sessions.get(session_id, {}).get('initial_cash', INITIAL_CASH)
        pv = portfolio_total_value(portfolio_sessions.get(session_id, {}))
        rows.append(
            {
                'rank': 0,
                'name': you_label,
                'returnPct': round(user_return_pct, 1),
                'profitAmount': _profit_amount(init_c, pv),
                'portfolioValue': round(pv, 2),
                'disciplineScore': user_discipline,
                'badge': 'Sen',
                'kind': 'player',
                'isYou': True,
                'portfolio': list(portfolio_sessions.get(session_id, {}).get('holdings', {}).keys()),
                'periodPnl': 0,
                'periodTradeCount': 0,
            }
        )

    sorted_rows = sorted(rows, key=lambda x: x['returnPct'], reverse=True)
    for i, r in enumerate(sorted_rows, start=1):
        r['rank'] = i

    top = sorted_rows[:24]
    your_row = next((r for r in sorted_rows if r.get('isYou')), None)
    if your_row and your_row['rank'] > 24:
        top.append(dict(your_row, badge=f"Sıra #{your_row['rank']} — {your_row.get('badge', '')}"[:96]))
    return top


def build_dashboard(sess: dict[str, Any], session_id: str) -> dict:
    # Try to build live dashboard; on failure return last cached dashboard for session
    try:
        holdings_out = []
        portfolio_value = float(sess['cash'])
        sector_weights = Counter()
    
        for symbol, position in sess['holdings'].items():
            if symbol not in market:
                continue
            price = market[symbol]['price']
            value = position['quantity'] * price
            pnl = (price - position['average_cost']) * position['quantity']
            cost_basis = position['quantity'] * position['average_cost']
            chg = market[symbol].get('change_pct')
            pnl_pct = (pnl / cost_basis * 100) if cost_basis else 0.0
            portfolio_value += value
            holdings_out.append(
                {
                    'symbol': symbol,
                    'quantity': position['quantity'],
                    'average_cost': round(position['average_cost'], 2),
                    'current_price': price,
                    'value': round(value, 2),
                    'pnl': round(pnl, 2),
                    'pnl_pct': round(pnl_pct, 2),
                    'cost_basis': round(cost_basis, 2),
                    'sector': market[symbol]['sector'],
                    'day_change_pct': round(float(chg), 2) if isinstance(chg, (int, float)) else None,
                    'weight_pct': None,
                }
            )
            holdings_out[-1]['asset_class'] = market[symbol].get('asset_class', 'equity')
            holdings_out[-1]['exchange'] = market[symbol].get('exchange', 'BIST')
            sector_weights[market[symbol]['sector']] += value

        holdings_out.sort(key=lambda item: item['value'], reverse=True)
        if portfolio_value > 0:
            for row in holdings_out:
                row['weight_pct'] = round((row['value'] / portfolio_value) * 100, 2)

        insight_data = analyze_behavior(
            sess['trades'], holdings_out, sector_weights, portfolio_value, float(sess['cash'])
        )
        
        # Profesyonel koç raporu
        coach_context = {
            'trades': sess['trades'],
            'holdings': holdings_out,
            'portfolioValue': portfolio_value,
            'cash': float(sess['cash']),
            'metrics': {
                'riskScore': insight_data['riskScore'],
                'disciplineScore': insight_data['disciplineScore'],
                'diversificationScore': insight_data['diversificationScore'],
                'patienceScore': insight_data['patienceScore'],
            },
        }
        
        professional_report = build_professional_coach_report(coach_context)
        
        insight_data['coach']['summary'] = professional_report['summary']
        insight_data['coach']['warnings'] = professional_report['warnings']
        insight_data['coach']['focus'] = professional_report.get('focus', '')

        ai_pv, ai_pnl, ai_ret = _compute_ai_agent_totals()
        init_c = sess.get('initial_cash', INITIAL_CASH)
        user_ret_pct = (portfolio_value - init_c) / init_c * 100 if init_c else 0.0
        last_ai_note = (ai_agent_state.get('last_analysis') or '')[:240]
        dname = session_display_names.get(session_id)
        leaderboard = build_leaderboard_rows(
            session_id, user_ret_pct, insight_data['disciplineScore'], dname
        )

        mm = dict(market_meta) if market_meta else {}
        mm['aiAutopilot'] = {
            'intervalSec': 180,
            'lastTick': ai_autopilot_state.get('last_tick'),
            'lastError': ai_autopilot_state.get('error'),
        }

        result = {
            'sessionId': session_id,
            'displayName': dname,
            'marketMeta': mm,
            'market': [
                {
                    'symbol': symbol,
                    'name': item['name'],
                    'exchange': item.get('exchange', 'BIST'),
                    'sector': item['sector'],
                    'price': item['price'],
                    'changePct': item.get('change_pct'),
                    'dayVolume': item.get('volume_label') or '—',
                    'volume_tl': item.get('volume_tl', 0),
                    'high': item.get('high'),
                    'low': item.get('low'),
                    'open': item.get('open'),
                    'bid': item.get('bid'),
                    'ask': item.get('ask'),
                    'prev_close': item.get('prev_close'),
                    'asset_class': item.get('asset_class', 'equity'),
                    'updateTime': item.get('update_time') or None,
                }
                for symbol, item in market.items()
            ],
            'rates': get_rates(),
            'rateChanges24h': get_rate_changes_24h(),
            'marketSummary': fetch_market_summary(),
            'holdings': holdings_out,
            'trades': list(sess['trades'])[:8],
            'leaderboard': leaderboard,
            'insights': insight_data['insights'],
            'coach': insight_data['coach'],
            'profile': insight_data['profile'],
            'portfolioValue': round(portfolio_value, 2),
            'cash': round(float(sess['cash']), 2),
            'pnl': round(portfolio_value - sess.get('initial_cash', INITIAL_CASH), 2),
            'portfolioSeries': build_portfolio_series(sess, portfolio_value),
            'performanceSeries': [
                {'label': 'Disiplin', 'value': insight_data['disciplineScore']},
                {'label': 'Risk', 'value': insight_data['riskScore']},
                {'label': 'Denge', 'value': insight_data['diversificationScore']},
                {'label': 'Sabır', 'value': insight_data['patienceScore']},
            ],
            'integrations': {
                'gemini': get_gemini_status(),
                'firebase': get_firebase_status(),
            },
            'aiCoach': {
                'portfolioValue': round(ai_pv, 2),
                'pnl': round(ai_pnl, 2),
                'returnPct': round(ai_ret, 2),
                'cash': round(float(ai_agent_state['cash']), 2),
                'lastAnalysis': last_ai_note,
                'lastPlanSource': ai_agent_state.get('last_plan_source') or 'demo',
            },
            'suitability': sess.get('suitability'),
            'disclaimer': 'Bu platform yatırım tavsiyesi vermez. Yalnızca eğitim ve davranışsal farkındalık amaçlıdır.',
        }

        # persist last successful dashboard snapshot for this session
        try:
            save_cache(f'dashboard_{session_id}', result)
        except Exception:
            pass
        return result
    except Exception:
        cached = load_cache(f'dashboard_{session_id}')
        if cached:
            return cached
        raise
    warnings: list[str] = []
    try:
        rows, meta = bootstrap_market_rows()
        us_rows, us_meta = fetch_nasdaq_rows()
        market.clear()
        market.update(rows)
        market.update(us_rows)
        try:
            extra_counts = _merge_additional_assets_into_market(market)
        except Exception as exc:
            warnings.append(f'External asset merge failed: {exc}')
            extra_counts = {}

        market_meta = _with_market_update_meta({
            **(meta or {}),
            'bist': meta,
            'nasdaq': us_meta,
            'extras': extra_counts,
            'symbolCount': len(market),
            'liveQuotes': int((meta or {}).get('liveQuotes', 0)) + int((us_meta or {}).get('liveQuotes', 0)) + int(extra_counts.get('crypto', 0) if isinstance(extra_counts, dict) else 0) + int(extra_counts.get('commodities', 0) if isinstance(extra_counts, dict) else 0) + int(extra_counts.get('warrants', 0) if isinstance(extra_counts, dict) else 0) + int(extra_counts.get('funds', 0) if isinstance(extra_counts, dict) else 0),
        })

        # persist successful market snapshot
        try:
            save_cache('market', {'market': market, 'market_meta': market_meta})
        except Exception:
            pass

        return {'success': True, 'data': {'updated': len(market), **market_meta}, 'warnings': warnings}
    except Exception as exc:
        # on failure, try to return last cached market
        warnings.append(str(exc))
        cached = load_cache('market')
        if cached:
            return {'success': True, 'data': {'cached': True, **cached.get('market_meta', {}) , 'market_count': len(cached.get('market', {}))}, 'warnings': warnings}
        return {'success': False, 'data': {}, 'warnings': warnings}


def build_portfolio_series(sess: dict[str, Any], portfolio_value: float) -> list[dict]:
    series = sess.get('portfolio_series', [])
    if len(series) > 1:
        return series
    
    base = [100000, 101700, 104200, 108400, 116900, 122300]
    delta = portfolio_value - base[-1]
    adjusted = [round(value + delta * (index / 5), 2) for index, value in enumerate(base)]
    labels = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Bugün']
    return [{'date': label, 'value': adjusted[index]} for index, label in enumerate(labels)]


def analyze_behavior(
    trades: list[dict],
    holdings_out: list[dict],
    sector_weights: Counter,
    portfolio_value: float,
    cash: float,
) -> dict:
    buy_count = sum(1 for trade in trades if trade['side'] == 'BUY')
    sell_count = sum(1 for trade in trades if trade['side'] == 'SELL')
    active_sectors = len(sector_weights) or 1
    concentration = max(sector_weights.values()) / max(portfolio_value - cash, 1) if sector_weights else 0

    risk_score = min(95, 38 + buy_count * 4 + sell_count * 2 + int(concentration * 30))
    discipline_score = max(35, 90 - buy_count * 2 - sell_count + (8 if holdings_out else 0))
    diversification_score = max(30, 100 - (active_sectors * 12) - int(concentration * 40))
    patience_score = max(30, 88 - len(trades) * 3 + (10 if sell_count < buy_count else 0))

    profile = classify_profile(risk_score, discipline_score, buy_count, sell_count, concentration)
    warnings = build_warnings(trades, holdings_out, concentration)

    insights = []
    if sell_count > buy_count and any(trade['side'] == 'SELL' for trade in trades[:3]):
        insights.append({
            'title': 'Panik Satış Eğilimi',
            'description': 'Son işlemlerde baskı anında pozisyon kapatma eğilimi görünüyor. Karar anında biraz daha beklemek davranış kaliteni artırabilir.',
            'severity': 'high',
        })
    else:
        insights.append({
            'title': 'İstikrarlı İşlem',
            'description': 'İşlemlerinin önemli bir kısmı planlı görünüyor. Bu ritmi korursan davranışsal puanın daha istikrarlı kalır.',
            'severity': 'low',
        })

    if concentration > 0.45:
        insights.append({
            'title': 'Yoğunlaşma Riski',
            'description': 'Portföyün tek bir sektörde yoğunlaşıyor. Bu, haber akışı geldiğinde duygusal dalgalanmayı artırabilir.',
            'severity': 'medium',
        })
    else:
        insights.append({
            'title': 'Çeşitlendirme Analizi',
            'description': 'Dağılım yapın fena değil ancak birkaç ek sektör ile portföy dayanıklılığını artırabilirsin.',
            'severity': 'medium',
        })

    if len(trades) > 6:
        insights.append({
            'title': 'Aşırı İşlem Uyarısı',
            'description': 'İşlem sıklığı artıyor. Daha az ama daha planlı işlem, davranış notunu yükseltir.',
            'severity': 'medium',
        })

    summary = {
        'riskScore': risk_score,
        'disciplineScore': discipline_score,
        'portfolioHealth': max(40, int((discipline_score + diversification_score) / 2)),
        'diversificationScore': diversification_score,
        'summary': f'Profilin {profile.lower()} çizgisine yakın. Bugün risk skoru {risk_score}; bu puan işlem sıklığı, pozisyon yoğunluğu ve nakit tamponunu birlikte okur. Disiplin skoru {discipline_score} ise planlılık ve duygusal kontrolün kısa özetidir.',
        'warnings': warnings,
        'patienceScore': patience_score,
    }

    return {'profile': profile, 'riskScore': risk_score, 'disciplineScore': discipline_score, 'diversificationScore': diversification_score, 'patienceScore': patience_score, 'coach': summary, 'insights': insights}


def classify_profile(risk_score: int, discipline_score: int, buy_count: int, sell_count: int, concentration: float) -> str:
    if discipline_score >= 84 and concentration < 0.35:
        return 'Long-Term Investor'
    if risk_score >= 78:
        return 'Risk Seeker'
    if sell_count > buy_count and discipline_score < 70:
        return 'Emotional Trader'
    if buy_count > sell_count and risk_score >= 60:
        return 'Momentum Trader'
    return 'Conservative Investor'


def build_warnings(trades: list[dict], holdings_out: list[dict], concentration: float) -> list[str]:
    warnings = []
    if trades and trades[0]['side'] == 'SELL':
        warnings.append('Kısa vadeli stres altında satış yapma eğilimi var')
    if concentration > 0.45:
        warnings.append('Tek sektör yoğunluğu fazla')
    if len(trades) >= 5:
        warnings.append('Aşırı işlem davranışı gözlemleniyor')
    if holdings_out and any(item['pnl'] < 0 for item in holdings_out):
        warnings.append('Zarar eden pozisyonlarda sabır test ediliyor')
    if not warnings:
        warnings.append('Davranış örüntüsü şu an dengeli görünüyor')
    return warnings


def detect_emotion_tag(side: str, symbol: str, quantity: int) -> str:
    if side == 'SELL' and quantity >= 200:
        return 'Panik riski'
    if side == 'BUY' and symbol in {'THYAO', 'ASELS'}:
        return 'Momentum sinyali'
    if quantity >= 300:
        return 'Yüksek inanç'
    return 'Planlı karar'


# ============================================================================
# KRIPTO TİCARET ENDPOİNTLERİ - Gerçek Fiyatlarla Sanal Portföy
# ============================================================================

@app.get('/api/crypto/market')
def get_crypto_market() -> dict:
    """Canlı kripto fiyatlarını al"""
    warnings: list[str] = []
    try:
        prices = get_crypto_prices()
        market_list = [
            {
                'symbol': symbol,
                'name': price_data['name'],
                'price': round(price_data['price'], 2),
                'change_24h': round(price_data['change_24h'], 2),
                'market_cap': int(price_data['market_cap']),
            }
            for symbol, price_data in (prices or {}).items()
        ]
        # persist last successful crypto snapshot
        try:
            save_cache('crypto_prices_snapshot', {'market': market_list, 'usdt': crypto_state['usdt']})
        except Exception:
            pass
        return {'success': True, 'data': {'market': market_list, 'usdt': crypto_state['usdt']}, 'warnings': warnings}
    except Exception as exc:
        warnings.append(str(exc))
        cached = load_cache('crypto_prices_snapshot')
        if cached:
            return {'success': True, 'data': cached, 'warnings': warnings}
        return {'success': False, 'data': {'market': [], 'usdt': crypto_state['usdt']}, 'warnings': warnings}


@app.post('/api/crypto/trades')
def create_crypto_trade(trade: CryptoTradeIn) -> dict:
    """Kripto alım-satım yap (gerçek fiyatlar, sanal cüzdan)"""
    symbol = trade.symbol.upper()
    prices = get_crypto_prices()
    
    if symbol not in prices:
        raise HTTPException(status_code=404, detail='Kripto para bulunamadı')
    
    current_price = prices[symbol]['price']
    holdings = crypto_state['holdings']
    leverage = trade.leverage
    
    # trade.amount represents the total position size in USDT
    required_margin = trade.amount / leverage
    
    current_holding = holdings.get(symbol, {'quantity': 0, 'average_cost': current_price, 'margin_used': 0.0, 'leverage': leverage})
    
    if trade.side == 'BUY':
        if crypto_state['usdt'] < required_margin:
            raise HTTPException(status_code=400, detail='Yeterli USDT yok')
        
        quantity = trade.amount / current_price
        total_quantity = current_holding['quantity'] + quantity
        blended_cost = (
            current_holding['quantity'] * current_holding['average_cost'] + quantity * current_price
        ) / total_quantity
        total_margin = current_holding.get('margin_used', 0.0) + required_margin
        
        holdings[symbol] = {
            'quantity': total_quantity,
            'average_cost': blended_cost,
            'margin_used': total_margin,
            'leverage': leverage,
        }
        crypto_state['usdt'] -= required_margin
    else:
        quantity = trade.amount / current_price
        if current_holding['quantity'] < quantity:
            raise HTTPException(status_code=400, detail='Satmak için yeterli kripto yok')
        
        pnl = (current_price - current_holding['average_cost']) * quantity
        margin_freed = current_holding.get('margin_used', 0.0) * (quantity / current_holding['quantity']) if current_holding['quantity'] > 0 else 0
        
        remaining_quantity = current_holding['quantity'] - quantity
        
        if remaining_quantity < 0.00001:  # Dust
            holdings.pop(symbol, None)
        else:
            holdings[symbol] = {
                'quantity': remaining_quantity,
                'average_cost': current_holding['average_cost'],
                'margin_used': current_holding.get('margin_used', 0.0) - margin_freed,
                'leverage': current_holding.get('leverage', 1.0),
            }
        crypto_state['usdt'] += (margin_freed + pnl)
    
    # Trade kaydını tut
    record = {
        'id': crypto_state['next_trade_id'],
        'symbol': symbol,
        'side': trade.side,
        'amount': trade.amount,
        'price': current_price,
        'timestamp': datetime.now(timezone.utc).strftime('%d.%m.%Y %H:%M'),
    }
    crypto_state['trades'].insert(0, record)
    crypto_state['next_trade_id'] += 1
    
    return get_crypto_portfolio()


@app.get('/api/crypto/portfolio')
def get_crypto_portfolio() -> dict:
    """Kripto portföy özeti"""
    prices = get_crypto_prices()
    holdings_out = []
    portfolio_value = crypto_state['usdt']
    
    for symbol, position in crypto_state['holdings'].items():
        if symbol in prices:
            price = prices[symbol]['price']
            value = position['quantity'] * price
            pnl = (price - position['average_cost']) * position['quantity']
            portfolio_value += value
            
            holdings_out.append({
                'symbol': symbol,
                'quantity': round(position['quantity'], 8),
                'average_cost': round(position['average_cost'], 2),
                'current_price': round(price, 2),
                'value': round(value, 2),
                'pnl': round(pnl, 2),
                'pnl_pct': round((pnl / (position['average_cost'] * position['quantity']) * 100), 2) if position['quantity'] > 0 else 0,
            })
    
    holdings_out.sort(key=lambda x: x['value'], reverse=True)
    
    return {
        'usdt': round(crypto_state['usdt'], 2),
        'holdings': holdings_out,
        'trades': crypto_state['trades'][:10],
        'portfolio_value': round(portfolio_value, 2),
        'portfolio_pnl': round(portfolio_value - INITIAL_CRYPTO_USDT, 2),
        'portfolio_pnl_pct': round(((portfolio_value - INITIAL_CRYPTO_USDT) / INITIAL_CRYPTO_USDT * 100), 2),
    }


async def _ai_autopilot_loop() -> None:
    """Sunucu açıkken periyodik sanal AI işlem adımı (kullanıcıdan bağımsız)."""
    await asyncio.sleep(75)
    while True:
        try:
            await asyncio.to_thread(perform_ai_coach_trading_step)
            ai_autopilot_state['last_tick'] = datetime.now(timezone.utc).isoformat()
            ai_autopilot_state['error'] = None
        except Exception as exc:
            ai_autopilot_state['error'] = str(exc)
        await asyncio.sleep(180)


@app.on_event('startup')
async def _startup_tasks() -> None:
    # _ai_autopilot_loop devre dışı — AI yatırımcı tamamen manuel
    asyncio.create_task(_market_update_loop())

async def _market_update_loop() -> None:
    """Periyodik olarak canlı fiyatları günceller ve snapshot kaydeder."""
    await asyncio.sleep(5)
    while True:
        try:
            _merge_additional_assets_into_market(market)

            # Snapshot kaydet
            try:
                save_snapshot(market)
            except Exception:
                pass
        except Exception:
            pass
        await asyncio.sleep(60)
