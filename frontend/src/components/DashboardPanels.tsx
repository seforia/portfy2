import { type ReactNode } from 'react';
import { ChevronUp, TrendingDown, TrendingUp, DollarSign, Euro, Landmark, BarChart3 } from 'lucide-react';
import type { StockItem } from '../types';

const compactCurrency = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 });
const compactCurrencyUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

export function getDefaultRates() {
  return { USDTRY: 32.0, EURTRY: 34.5, GBPTRY: 40.0, EURUSD: 0.92, GBPUSD: 0.79, XAUUSD: 2350.0, XAGUSD: 28.0 };
}

function isUsdAsset(stock: StockItem) {
  const assetClass = String(stock.asset_class ?? '').toLowerCase();
  const exchange = String(stock.exchange ?? '').toUpperCase();
  const symbol = stock.symbol.toUpperCase();
  return exchange === 'NASDAQ' || exchange === 'CRYPTO' || assetClass === 'crypto' || symbol.startsWith('CRYPTO:');
}

export function formatPrice(price: number, stock: StockItem, rates?: Record<string, number>): { price: string; tlEquiv: string | null } {
  if (isUsdAsset(stock)) {
    const usdPrice = compactCurrencyUsd.format(price);
    const r = rates?.['USDTRY'] ?? 32.0;
    const tlEquiv = compactCurrency.format(price * r);
    return { price: usdPrice, tlEquiv };
  }
  return { price: compactCurrency.format(price), tlEquiv: null };
}

export function Panel({ title, subtitle, icon, children, className = '' }: { title: string; subtitle?: string; icon: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`arena-card p-6 ${className}`}>
      <div className="mb-5 flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-arena-primaryLight text-arena-primary">{icon}</div>
        <div>
          <h2 className="font-display text-lg font-bold text-arena-text">{title}</h2>
          {subtitle && <p className="text-xs text-arena-textMuted">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export function StatusPill({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-arena-border bg-white px-3 py-1.5 text-xs font-medium text-arena-textSecondary">
      <span className="text-arena-primary">{icon}</span>
      <span>{label}</span>
    </div>
  );
}

export function RiskRing({ value }: { value: number }) {
  const offset = 226 - (226 * value) / 100;
  const color = value > 70 ? '#dc2626' : value > 40 ? '#d97706' : '#16a34a';
  return (
    <div className="relative h-20 w-20">
      <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
        <circle cx="40" cy="40" r="36" stroke="#e2e8f0" strokeWidth="7" fill="none" />
        <circle cx="40" cy="40" r="36" stroke={color} strokeWidth="7" strokeLinecap="round" fill="none" strokeDasharray="226" strokeDashoffset={offset} className="transition-all duration-700" />
      </svg>
      <div className="absolute inset-0 grid place-items-center font-display text-lg font-bold text-arena-text">{value}</div>
    </div>
  );
}

export function ProfileMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-arena-border bg-arena-hoverBg p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-arena-textMuted">{label}</p>
      <p className="mt-1.5 font-display text-lg font-bold text-arena-text">{value}</p>
    </div>
  );
}

function StockMark({ stock }: { stock: StockItem }) {
  const letters = stock.symbol.replace(/^(CRYPTO:|FON:|CMD:)/, '').slice(0, 2).toUpperCase();
  const hue = Array.from(stock.symbol).reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 360;
  return (
    <div
      className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-xs font-bold text-white shadow-sm"
      style={{ background: `linear-gradient(135deg, hsl(${hue} 62% 42%), hsl(${(hue + 38) % 360} 72% 34%))` }}
      aria-hidden
    >
      {letters}
    </div>
  );
}

export function MarketCard({
  stock,
  expanded = false,
  onToggle,
  children,
  rates,
}: {
  stock: StockItem;
  expanded?: boolean;
  onToggle?: () => void;
  children?: ReactNode;
  rates?: Record<string, number>;
}) {
  const pos = stock.changePct >= 0;
  const { price, tlEquiv } = formatPrice(stock.price, stock, rates);

  return (
    <div className={`arena-card arena-card-lift overflow-hidden ${expanded ? 'ring-2 ring-arena-primary/20' : ''}`}>
      <button type="button" onClick={onToggle} className="block w-full p-4 text-left">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <StockMark stock={stock} />
            <div className="min-w-0">
              <p className="text-sm font-bold text-arena-text truncate">{stock.name}</p>
              <p className="mt-0.5 text-xs text-arena-textMuted">{stock.symbol}</p>
              <p className="mt-1 text-[10px] font-semibold uppercase text-arena-textMuted">{stock.exchange ?? 'BIST'} · {stock.asset_class ?? 'equity'}</p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1 text-xs font-semibold ${pos ? 'text-arena-success' : 'text-arena-danger'}`}>
            {pos ? <ChevronUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            {pos ? '+' : ''}{stock.changePct}%
          </span>
        </div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <div className="flex items-end gap-2">
              <p className="font-display text-xl font-bold text-arena-text">{price}</p>
              {expanded && tlEquiv && (
                <p className="mb-0.5 text-xs font-semibold text-arena-textSecondary">≈ {tlEquiv}</p>
              )}
            </div>
            <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-arena-textMuted">{stock.sector}</p>
          </div>
          <div className="rounded-lg border border-arena-border bg-arena-hoverBg px-2.5 py-1.5 text-right">
            <p className="text-xs font-semibold text-arena-text">{stock.dayVolume}</p>
            <p className="text-[10px] text-arena-textMuted">Hacim</p>
          </div>
        </div>
      </button>
      {expanded && children && (
        <div className="border-t border-arena-border bg-white p-4">
          {children}
        </div>
      )}
    </div>
  );
}

interface RateItem {
  key: string;
  label: string;
  icon: ReactNode;
  value: number | null;
  unit: string;
  change?: number | null;
  changeLabel: string;
  kind: 'market' | 'rate';
}

function getExchangeSummaryValue(market: StockItem[] | undefined, exchange: string): number | null {
  const exchangeRows = (market ?? []).filter((stock) => String(stock.exchange ?? 'BIST').toUpperCase() === exchange);
  const indexLike = exchangeRows.find((stock) => {
    const symbol = stock.symbol.toUpperCase();
    return symbol === 'XU100' || symbol === 'BIST100' || symbol === '^IXIC' || symbol === 'IXIC' || symbol === 'NASDAQ';
  });

  if (indexLike && Number.isFinite(Number(indexLike.price))) return Number(indexLike.price);

  const prices = exchangeRows
    .map((stock) => Number(stock.price))
    .filter((value) => Number.isFinite(value) && value > 0);

  if (!prices.length) return null;
  return prices.reduce((sum, value) => sum + value, 0) / prices.length;
}

function getExchangeDailyChange(market: StockItem[] | undefined, exchange: string): number | null {
  const changes = (market ?? [])
    .filter((stock) => String(stock.exchange ?? 'BIST').toUpperCase() === exchange)
    .map((stock) => Number(stock.changePct))
    .filter((value) => Number.isFinite(value));

  if (!changes.length) return null;
  return changes.reduce((sum, value) => sum + value, 0) / changes.length;
}

function formatChange(change: number | null | undefined): string {
  if (change == null || !Number.isFinite(change)) return '-';
  return `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`;
}

function formatMarketValue(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '-';
  return value.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatRateValue(item: RateItem): string {
  if (item.value == null || !Number.isFinite(item.value)) return '-';
  const digits = item.key.includes('XAU') ? 0 : 4;
  return item.value.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function RatesPanel({
  rates,
  rateChanges24h,
  marketSummary,
  market,
  onRefresh,
}: {
  rates?: Record<string, number>;
  rateChanges24h?: Record<string, number | null>;
  marketSummary?: Record<string, { price?: number | null; changePct?: number | null }>;
  market?: StockItem[];
  onRefresh?: () => void;
}) {
  const r = rates ?? getDefaultRates();
  const bistValue = marketSummary?.BIST?.price ?? getExchangeSummaryValue(market, 'BIST');
  const nasdaqValue = marketSummary?.NASDAQ?.price ?? getExchangeSummaryValue(market, 'NASDAQ');
  const bistChange = marketSummary?.BIST?.changePct ?? getExchangeDailyChange(market, 'BIST');
  const nasdaqChange = marketSummary?.NASDAQ?.changePct ?? getExchangeDailyChange(market, 'NASDAQ');
  const items: RateItem[] = [
    { key: 'BIST', label: 'BIST', icon: <BarChart3 className="h-4 w-4" />, value: bistValue, unit: '', change: bistChange, changeLabel: 'günlük değişim', kind: 'market' },
    { key: 'NASDAQ', label: 'NASDAQ', icon: <TrendingUp className="h-4 w-4" />, value: nasdaqValue, unit: '', change: nasdaqChange, changeLabel: 'günlük değişim', kind: 'market' },
    { key: 'USDTRY', label: 'USD/TRY', icon: <DollarSign className="h-4 w-4" />, value: r.USDTRY, unit: '₺', change: rateChanges24h?.USDTRY, changeLabel: 'son 24 saat', kind: 'rate' },
    { key: 'EURTRY', label: 'EUR/TRY', icon: <Euro className="h-4 w-4" />, value: r.EURTRY, unit: '₺', change: rateChanges24h?.EURTRY, changeLabel: 'son 24 saat', kind: 'rate' },
    { key: 'GBPTRY', label: 'GBP/TRY', icon: <Landmark className="h-4 w-4" />, value: r.GBPTRY, unit: '₺', change: rateChanges24h?.GBPTRY, changeLabel: 'son 24 saat', kind: 'rate' },
    { key: 'EURUSD', label: 'EUR/USD', icon: <BarChart3 className="h-4 w-4" />, value: r.EURUSD, unit: '$', change: rateChanges24h?.EURUSD, changeLabel: 'son 24 saat', kind: 'rate' },
    { key: 'XAUUSD', label: 'Altın (ONS)', icon: <TrendingUp className="h-4 w-4" />, value: r.XAUUSD, unit: '$', change: rateChanges24h?.XAUUSD, changeLabel: 'son 24 saat', kind: 'rate' },
  ];

  return (
    <div className="rounded-2xl border border-arena-border bg-white shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-arena-border bg-gradient-to-r from-arena-hoverBg to-white">
        <h3 className="flex items-center gap-2 text-sm font-bold text-arena-textSecondary">
          <Landmark className="h-4 w-4 text-arena-primary" />
          Piyasa Özeti
        </h3>
        {onRefresh && (
          <button onClick={onRefresh} className="text-xs font-medium text-arena-textMuted hover:text-arena-primary transition-colors">
            Güncelle
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-7 divide-x divide-y xl:divide-y-0 border-b border-arena-border last:border-b-0">
        {items.map((item) => (
          <div key={item.key} className="px-4 py-3.5 text-center">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-arena-textMuted mb-1.5">
              {item.icon}
              {item.label}
            </div>
            <p className="font-display text-base font-bold text-arena-text">
              {item.kind === 'market'
                ? formatMarketValue(item.value)
                : `${formatRateValue(item)} ${item.unit}`}
            </p>
            <p className={`mt-1 inline-flex items-center justify-center gap-1 text-[11px] font-semibold ${
              item.change == null ? 'text-arena-textMuted' : item.change >= 0 ? 'text-arena-success' : 'text-arena-danger'
            }`}>
              {item.change != null && (item.change >= 0 ? <ChevronUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />)}
              {item.change == null
                ? item.kind === 'market' ? 'günlük değişim verisi yok' : '24s değişim verisi yok'
                : `${formatChange(item.change)} ${item.changeLabel}`}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
