"""Binance API entegrasyonu - Gerçek kripto fiyatları almak için"""

import httpx
from typing import Optional
import logging

from .cache import load_cache, save_cache

BINANCE_API = "https://api.binance.com/api/v3"

# Kripto paralar - Binance Sembolleri
CRYPTOS = {
    'BTC': {'symbol': 'BTCUSDT', 'name': 'Bitcoin'},
    'ETH': {'symbol': 'ETHUSDT', 'name': 'Ethereum'},
    'SOL': {'symbol': 'SOLUSDT', 'name': 'Solana'},
    'XRP': {'symbol': 'XRPUSDT', 'name': 'XRP'},
    'ADA': {'symbol': 'ADAUSDT', 'name': 'Cardano'},
    'AVAX': {'symbol': 'AVAXUSDT', 'name': 'Avalanche'},
    'DOGE': {'symbol': 'DOGEUSDT', 'name': 'Dogecoin'},
    'LINK': {'symbol': 'LINKUSDT', 'name': 'Chainlink'},
    'DOT': {'symbol': 'DOTUSDT', 'name': 'Polkadot'},
    'MATIC': {'symbol': 'MATICUSDT', 'name': 'Polygon'},
}

def get_crypto_prices() -> dict[str, dict]:
    """Binance'den gerçek kripto fiyatlarını al"""
    warnings: list[str] = []
    try:
        symbols_str = '["' + '","'.join([info['symbol'] for info in CRYPTOS.values()]) + '"]'
        with httpx.Client(timeout=5.0) as client:
            response = client.get(f"{BINANCE_API}/ticker/24hr", params={'symbols': symbols_str})

        # Specific handling for geo-restriction / 451
        if response.status_code == 451:
            warnings.append('Binance returned 451; trying CoinGecko fallback')
            raise httpx.HTTPStatusError('451', request=response.request, response=response)

        response.raise_for_status()
        data = response.json()

        # Veri dönüştürme
        prices: dict[str, dict] = {}
        for item in data:
            for crypto_key, info in CRYPTOS.items():
                if info['symbol'] == item.get('symbol'):
                    prices[crypto_key] = {
                        'name': info['name'],
                        'price': float(item.get('lastPrice', 0) or 0),
                        'change_24h': float(item.get('priceChangePercent', 0) or 0),
                        'market_cap': float(item.get('quoteVolume', 0) or 0) * 100,
                    }
                    break

        if prices:
            save_cache('crypto_prices', prices)
            return prices
        warnings.append('Binance returned empty payload')
    except Exception as exc:  # try CoinGecko
        logging.warning(f'Binance error: {exc}')
        # try CoinGecko fallback
        try:
            # map ids
            id_map = {
                'BTC': 'bitcoin',
                'ETH': 'ethereum',
                'SOL': 'solana',
                'XRP': 'ripple',
                'ADA': 'cardano',
                'AVAX': 'avalanche-2',
                'DOGE': 'dogecoin',
                'LINK': 'chainlink',
                'DOT': 'polkadot',
                'MATIC': 'matic-network',
            }
            ids = ','.join(set(id_map.values()))
            with httpx.Client(timeout=6.0) as client:
                cg = client.get(
                    'https://api.coingecko.com/api/v3/simple/price',
                    params={'ids': ids, 'vs_currencies': 'usd', 'include_24hr_change': 'true', 'include_market_cap': 'true'},
                )
            cg.raise_for_status()
            cgdata = cg.json()
            prices = {}
            for k, info in CRYPTOS.items():
                cid = id_map.get(k)
                if not cid or cid not in cgdata:
                    continue
                entry = cgdata[cid]
                prices[k] = {
                    'name': info['name'],
                    'price': float(entry.get('usd') or 0),
                    'change_24h': float(entry.get('usd_24h_change') or 0),
                    'market_cap': float(entry.get('usd_market_cap') or 0),
                }
            if prices:
                save_cache('crypto_prices', prices)
                warnings.append('Used CoinGecko fallback for Binance')
                return prices
        except Exception as exc2:
            logging.warning(f'CoinGecko fallback failed: {exc2}')

    # final fallback: cached or static
    cached = load_cache('crypto_prices')
    if cached:
        warnings.append('Returning cached crypto prices')
        return cached

    # last resort
    if warnings:
        logging.warning(' ; '.join(warnings))
    return get_fallback_prices()

def get_fallback_prices() -> dict[str, dict]:
    """API başarısız olursa sabit fiyatlar kullan"""
    return {
        'BTC': {'name': 'Bitcoin', 'price': 67000, 'change_24h': 2.5, 'market_cap': 1300000000000},
        'ETH': {'name': 'Ethereum', 'price': 3500, 'change_24h': 1.8, 'market_cap': 420000000000},
        'SOL': {'name': 'Solana', 'price': 142, 'change_24h': 4.1, 'market_cap': 63000000000},
        'XRP': {'name': 'XRP', 'price': 2.45, 'change_24h': -1.2, 'market_cap': 130000000000},
        'ADA': {'name': 'Cardano', 'price': 0.98, 'change_24h': 3.2, 'market_cap': 35000000000},
        'AVAX': {'name': 'Avalanche', 'price': 35, 'change_24h': 1.5, 'market_cap': 13000000000},
        'DOGE': {'name': 'Dogecoin', 'price': 0.38, 'change_24h': 5.6, 'market_cap': 55000000000},
        'LINK': {'name': 'Chainlink', 'price': 15, 'change_24h': 2.1, 'market_cap': 9000000000},
        'DOT': {'name': 'Polkadot', 'price': 7.5, 'change_24h': -0.5, 'market_cap': 10000000000},
        'MATIC': {'name': 'Polygon', 'price': 0.75, 'change_24h': 0.8, 'market_cap': 7000000000},
    }

