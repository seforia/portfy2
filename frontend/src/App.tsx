import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Area, AreaChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, BadgeCheck, Banknote, Bot, Brain, Building2, CalendarDays, ChartColumnBig, CircleDollarSign, Coins, Eye, Flame, ShieldCheck, Sparkles, Target, TrendingUp, Trophy, Users, Wallet, ListOrdered, ServerOff, ArrowUp, ArrowDown, ChevronDown, ChevronUp, LogOut, ArrowRight } from 'lucide-react';
import { apiFetch } from './api';
import { mockDashboard } from './data/mock';
import { InsightCard } from './components/InsightCard';
import { MetricCard } from './components/MetricCard';
import { CryptoTrade } from './components/CryptoTrade';
import { Sidebar, type NavPage } from './components/Sidebar';
import { MarketTicker } from './components/MarketTicker';
import { Panel, StatusPill, RiskRing, ProfileMetric, MarketCard, RatesPanel, formatPrice } from './components/DashboardPanels';
import { NewsFeed } from './components/NewsFeed';
import { Academy } from './components/Academy';

import { AiCoachChat } from './components/AiCoachChat';
import { SuitabilityTest } from './components/SuitabilityTest';

import { ChatbotPanel } from './components/ChatbotPanel';
import { LoginScreen } from './components/LoginScreen';
import { useAuth } from './AuthContext';
import type { AiCoachPortfolioResponse, DashboardData, FundRow, Holding, ManualCoachReport, ProfileName, StockItem } from './types';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
const cur = new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY',maximumFractionDigits:0});
const cur2 = new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY',maximumFractionDigits:2});
const num = new Intl.NumberFormat('tr-TR');

function holdingPx(h: Holding): number {
  return h.currentPrice ?? h.current_price ?? 0;
}
function holdingAvg(h: Holding): number {
  return h.averageCost ?? h.average_cost ?? 0;
}

const profileColors: Record<ProfileName,string> = {
  'Conservative Investor':'bg-emerald-500','Momentum Trader':'bg-amber-500',
  'Risk Seeker':'bg-rose-500','Long-Term Investor':'bg-blue-500','Emotional Trader':'bg-red-500',
};
const BIST_HIGHLIGHT: string[] = ['THYAO','AKBNK','GARAN','ASELS','BIMAS','TUPRS','EREGL','KCHOL','SAHOL','TCELL','FROTO','ENKAI','ISCTR','YKBNK','PETKM','ASTOR'];
const pieColors = ['#4f46e5','#0ea5e9','#d97706','#16a34a'];
const emptyForm = { symbol:'THYAO', side:'BUY' as 'BUY'|'SELL', quantity:10, amount: 1000, leverage: 1 };
type MarketSortKey = 'featured' | 'symbolAsc' | 'priceDesc' | 'priceAsc' | 'changeDesc' | 'changeAsc' | 'volumeDesc';
type MarketCategoryKey = 'all' | 'bist' | 'nasdaq' | 'crypto' | 'fund' | 'warrant' | 'commodity' | 'other';
type LeaderboardPeriod = 'daily' | 'weekly' | 'monthly' | 'all';
type ThemeMode = 'light' | 'dark';
const marketSortOptions: { value: MarketSortKey; label: string }[] = [
  { value: 'featured', label: 'Öne çıkan' },
  { value: 'symbolAsc', label: 'Sembol A-Z' },
  { value: 'priceDesc', label: 'Fiyat yüksek' },
  { value: 'priceAsc', label: 'Fiyat düşük' },
  { value: 'changeDesc', label: 'En çok yükselen' },
  { value: 'changeAsc', label: 'En çok düşen' },
  { value: 'volumeDesc', label: 'Hacim yüksek' },
];
const leaderboardPeriods: { value: LeaderboardPeriod; label: string; subtitle: string }[] = [
  { value: 'daily', label: 'Gun', subtitle: 'Bugunun liderleri' },
  { value: 'weekly', label: 'Hafta', subtitle: 'Haftanin portfoyleri' },
  { value: 'monthly', label: 'Ay', subtitle: 'Aylik performans' },
  { value: 'all', label: 'Tum zamanlar', subtitle: 'Genel siralama' },
];
const marketCategoryOrder: Exclude<MarketCategoryKey, 'all'>[] = ['bist', 'nasdaq', 'crypto', 'fund', 'warrant', 'commodity', 'other'];
const marketCategoryTitles: Record<MarketCategoryKey, string> = {
  all: 'Tümü',
  bist: 'BIST hisseleri',
  nasdaq: 'NASDAQ hisseleri',
  crypto: 'Kripto varlıklar',
  fund: 'Yatırım fonları',
  warrant: 'Varantlar',
  commodity: 'Emtialar',
  other: 'Diğer semboller',
};
const marketCategorySubtitles: Record<MarketCategoryKey, string> = {
  all: 'Tüm varlık sınıfları',
  bist: 'Borsa İstanbul pay senetleri',
  nasdaq: 'ABD teknoloji ve büyük ölçekli hisseler',
  crypto: 'Canlı kripto fiyatları',
  fund: 'TEFAS ve fon evreni',
  warrant: 'Kaldıraçlı BIST ürünleri',
  commodity: 'Altın, petrol ve küresel emtia',
  other: 'Sınıflandırılmamış varlıklar',
};

function scoreBandLabel(value: number): string {
  if (value >= 80) return 'Çok güçlü';
  if (value >= 65) return 'Güçlü';
  if (value >= 45) return 'Dengeli';
  if (value >= 30) return 'Daha temkinli';
  return 'Çok temkinli';
}

function minutesAgoLabel(value?: string): string {
  if (!value) return 'Son güncelleme bilinmiyor';
  const ts = new Date(value).getTime();
  if (!Number.isFinite(ts)) return 'Son güncelleme bilinmiyor';
  const minutes = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (minutes < 1) return 'Son güncelleme az önce';
  if (minutes < 60) return `Son güncelleme ${minutes} dk önce`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Son güncelleme ${hours} sa önce`;
  return `Son güncelleme ${Math.floor(hours / 24)} gün önce`;
}

function sortMarketRows(rows: StockItem[], sortKey: MarketSortKey): StockItem[] {
  const copy = [...rows];
  switch (sortKey) {
    case 'symbolAsc':
      return copy.sort((a, b) => a.symbol.localeCompare(b.symbol, 'tr'));
    case 'priceDesc':
      return copy.sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    case 'priceAsc':
      return copy.sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
    case 'changeDesc':
      return copy.sort((a, b) => (b.changePct ?? -Infinity) - (a.changePct ?? -Infinity));
    case 'changeAsc':
      return copy.sort((a, b) => (a.changePct ?? Infinity) - (a.changePct ?? Infinity));
    case 'volumeDesc':
      return copy.sort((a, b) => (b.volume_tl ?? 0) - (a.volume_tl ?? 0));
    default:
      return rows;
  }
}

function marketCategoryFor(stock: StockItem): Exclude<MarketCategoryKey, 'all'> {
  const assetClass = String(stock.asset_class ?? '').toLowerCase();
  const exchange = String(stock.exchange ?? '').toUpperCase();
  const symbol = stock.symbol.toUpperCase();
  if (assetClass === 'crypto' || exchange === 'CRYPTO' || symbol.startsWith('CRYPTO:')) return 'crypto';
  if (assetClass === 'fund' || symbol.startsWith('FON:')) return 'fund';
  if (assetClass === 'warrant' || stock.sector === 'Varant') return 'warrant';
  if (assetClass === 'commodity' || symbol.startsWith('CMD:')) return 'commodity';
  if (exchange === 'NASDAQ') return 'nasdaq';
  if (exchange === 'BIST' || assetClass === 'equity') return 'bist';
  return 'other';
}

function MarketCategoryBlock({ title, subtitle, rows, renderCard, limit }: { title: string; subtitle: string; rows: StockItem[]; renderCard: (stock: StockItem) => ReactNode; limit?: number }) {
  const visibleRows = typeof limit === 'number' ? rows.slice(0, limit) : rows;
  if (!rows.length) return null;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-arena-border pb-2">
        <div>
          <h3 className="font-display text-base font-bold text-arena-text">{title}</h3>
          <p className="text-xs text-arena-textMuted">{subtitle}</p>
        </div>
        <span className="rounded-full border border-arena-border bg-arena-hoverBg px-2.5 py-1 text-xs font-semibold text-arena-textSecondary">
          {rows.length} sembol
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleRows.map((s) => (
          renderCard(s)
        ))}
      </div>
      {visibleRows.length < rows.length && (
        <p className="text-xs text-arena-textMuted">{rows.length - visibleRows.length} sembol daha arama veya sıralama ile listelenebilir.</p>
      )}
    </section>
  );
}

function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'light';
    return window.localStorage.getItem('arena-theme') === 'dark' ? 'dark' : 'light';
  });
  const [page, setPage] = useState<NavPage>('dashboard');
  const [mob, setMob] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [data, setData] = useState<DashboardData>(mockDashboard);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [sub, setSub] = useState(false);
  const [ref, setRef] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [aiPortfolio, setAiPortfolio] = useState<AiCoachPortfolioResponse | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [manualCoach, setManualCoach] = useState<ManualCoachReport | null>(null);
  const [manualCoachBusy, setManualCoachBusy] = useState(false);
  const [marketQuery, setMarketQuery] = useState('');
  const [marketSort, setMarketSort] = useState<MarketSortKey>('featured');
  const [activeMarketCategory, setActiveMarketCategory] = useState<MarketCategoryKey>('all');
  const [expandedSymbols, setExpandedSymbols] = useState<Set<string>>(new Set());
  const [prefillTrades, setPrefillTrades] = useState<Record<string, any>>({});
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [lbBusy, setLbBusy] = useState(false);
  const [lbPeriod, setLbPeriod] = useState<LeaderboardPeriod>('weekly');
  const [funds, setFunds] = useState<FundRow[]>([]);
  const [fundsMeta, setFundsMeta] = useState<{ count?: number; source?: string; error?: string }>({});
  const [fundsLoading, setFundsLoading] = useState(false);

  const [warrants, setWarrants] = useState<any[]>([]);
  const [commodities, setCommodities] = useState<any[]>([]);
  const [viop, setViop] = useState<any | null>(null);
  const [viopForm, setViopForm] = useState({ symbol: '', side: 'LONG' as 'LONG' | 'SHORT' | 'CLOSE', contracts: 1 });
  const [viopBusy, setViopBusy] = useState(false);
  const [lbHover, setLbHover] = useState<number | null>(null);
  const [expandedLbIndex, setExpandedLbIndex] = useState<number | null>(null);
  const [lbFetching, setLbFetching] = useState<Record<number, boolean>>({});
  const [symbolInsights, setSymbolInsights] = useState<Record<string, {insight: string, sentiment: string}>>({});
  const [insightLoading, setInsightLoading] = useState<Record<string, boolean>>({});
  const [showAuthModal, setShowAuthModal] = useState(true);
  
  const { user, logout, isGuest, guestLogin } = useAuth();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    window.localStorage.setItem('arena-theme', theme);
  }, [theme]);

  async function handleAuthSuccess() {
    setShowAuthModal(false);
    await load();
  }

  async function handleLogout() {
    try {
      await logout();
      setData(mockDashboard);
      setShowAuthModal(true);
    } catch {
      setMsg('Çıkış başarısız oldu.');
    }
  }

  async function fetchSymbolInsight(symbol: string) {
    setInsightLoading(prev => ({ ...prev, [symbol]: true }));
    try {
      const r = await apiFetch(`${API}/api/ai/insight/${symbol}`);
      if(r.ok) {
        const insight = await r.json();
        setSymbolInsights(prev => ({ ...prev, [symbol]: insight }));
      }
    } finally {
      setInsightLoading(prev => ({ ...prev, [symbol]: false }));
    }
  }

  async function load() {
    try {
      const r = await apiFetch(`${API}/api/dashboard`);
      if(!r.ok) throw 0;
      setData(await r.json());
      setMsg('Canlı piyasa verileri yüklendi.');
    } catch { 
      // Sunucu kapalıysa veya hata verdiyse
      setData(mockDashboard); 
      setMsg('Bağlantı hatası: Sunucuya ulaşılamadı. Demo veriler gösteriliyor.'); 
    }
    finally { setLoading(false); }
  }

  useEffect(()=>{
    load();
    const interval = setInterval(async () => {
      try {
        const refreshRes = await apiFetch(`${API}/api/market/refresh`, { method: 'POST' });
        if (refreshRes.ok) {
          const dashboardRes = await apiFetch(`${API}/api/dashboard`);
          if (dashboardRes.ok) setData(await dashboardRes.json());
        }
      } catch (e) {
        console.log('Arka plan güncellemesi başarısız.');
      }
    }, 30000);
    return () => clearInterval(interval);
  },[]);

  // Handle auth modal visibility
  useEffect(() => {
    if (data.displayName && !loading) {
      setShowAuthModal(false);
    }
  }, [data.displayName, loading]);

  // Auto-hide toast messages after a short delay
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(''), 3500);
    return () => clearTimeout(id);
  }, [msg]);

  useEffect(() => {
    if (page !== 'aiInvestor') return;
    let cancelled = false;
    (async () => {
      try {
        const r = await apiFetch(`${API}/api/ai-coach`);
        if (r.ok && !cancelled) setAiPortfolio(await r.json() as AiCoachPortfolioResponse);
      } catch {
        if (!cancelled) setAiPortfolio(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [page]);

  useEffect(() => {
    if (page !== 'leaderboard') return;
    refreshLeaderboardOnly();
  }, [page, lbPeriod]);

  useEffect(() => {
    if (page !== 'leaderboard') return;
    const interval = setInterval(() => {
      refreshLeaderboardOnly(true);
    }, 10000);
    return () => clearInterval(interval);
  }, [page, lbPeriod]);

  useEffect(() => {
    if (page !== 'market') return;
    let cancelled = false;
    (async () => {
      setFundsLoading(true);
      try {
        const r = await apiFetch(`${API}/api/funds?limit=500`);
        if (!r.ok) throw new Error('funds');
        const j = (await r.json()) as { funds: FundRow[]; meta: typeof fundsMeta };
        if (!cancelled) {
          setFunds(j.funds ?? []);
          setFundsMeta(j.meta ?? {});
        }
      } catch {
        if (!cancelled) {
          setFunds([]);
          setFundsMeta({ error: 'Fon verisi alınamadı' });
        }
      } finally {
        if (!cancelled) setFundsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [page]);

  useEffect(() => {
    if (page === 'warrants' && !warrants.length) {
      apiFetch(`${API}/api/warrants`).then(r => r.json()).then(d => setWarrants(d.warrants)).catch(console.error);
    }
    if (page === 'commodities' && !commodities.length) {
      apiFetch(`${API}/api/commodities`).then(r => r.json()).then(d => setCommodities(d.commodities)).catch(console.error);
    }
    if (page === 'viop') {
      apiFetch(`${API}/api/viop`).then(r => r.json()).then(d => {
        setViop(d);
        if (!viopForm.symbol && d.contracts?.length) setViopForm(f => ({ ...f, symbol: d.contracts[0].symbol }));
      }).catch(console.error);
    }
  }, [page, warrants.length, commodities.length, viopForm.symbol]);

  const mmap = useMemo(()=>Object.fromEntries(data.market.map(i=>[i.symbol,i])),[data.market]);
  const featuredMarket = useMemo(() => {
    const bySym = new Map(data.market.map((s) => [s.symbol, s]));
    const primary: StockItem[] = [];
    for (const s of BIST_HIGHLIGHT) {
      const row = bySym.get(s);
      if (row) primary.push(row);
    }
    const seen = new Set(primary.map((x) => x.symbol));
    const fill = data.market.filter((x) => !seen.has(x.symbol));
    return [...primary, ...fill].slice(0, 12);
  }, [data.market]);
  const marketFiltered = useMemo(() => {
    const q = marketQuery.trim().toUpperCase();
    const rows = q
      ? data.market.filter(
      (m) => m.symbol.includes(q) || m.name.toUpperCase().includes(q) || m.sector.toUpperCase().includes(q)
        )
      : data.market;
    const categoryRows = activeMarketCategory === 'all' ? rows : rows.filter((row) => marketCategoryFor(row) === activeMarketCategory);
    return sortMarketRows(categoryRows, marketSort);
  }, [activeMarketCategory, data.market, marketQuery, marketSort]);
  const marketCategoryCounts = useMemo(() => {
    const counts = Object.fromEntries(['all', ...marketCategoryOrder].map((key) => [key, 0])) as Record<MarketCategoryKey, number>;
    for (const row of data.market) {
      counts.all += 1;
      counts[marketCategoryFor(row)] += 1;
    }
    return counts;
  }, [data.market]);
  const marketGroups = useMemo(() => {
    const grouped = Object.fromEntries(marketCategoryOrder.map((key) => [key, [] as StockItem[]])) as Record<Exclude<MarketCategoryKey, 'all'>, StockItem[]>;
    for (const row of marketFiltered) {
      grouped[marketCategoryFor(row)].push(row);
    }
    return marketCategoryOrder
      .map((key) => ({ key, rows: grouped[key] }))
      .filter((group) => group.rows.length > 0);
  }, [marketFiltered]);
  const marketUpdateLabel = minutesAgoLabel(data.marketMeta?.lastUpdatedAt);
  const hasLiveMarketWarning = Boolean(data.marketMeta?.staleWarning || data.marketMeta?.isLive === false || (data.marketMeta?.liveQuotes ?? 0) === 0);
  const currentSymbol = mmap[form.symbol];
  const currentSymbolExchange = (currentSymbol?.exchange || 'BIST').toUpperCase();
  const currentSymbolIsBist = currentSymbolExchange === 'BIST';
  const pChange = ((data.portfolioValue-100000)/100000)*100;
  const cashRatio = data.portfolioValue > 0 ? (data.cash / data.portfolioValue) * 100 : 0;
  const weeklySeries = useMemo(() => {
    const raw = (data.portfolioSeries ?? []).slice(-7);
    return raw.map((point, idx) => {
      const prev = idx > 0 ? raw[idx - 1].value : point.value;
      const delta = idx > 0 ? point.value - prev : 0;
      const deltaPct = idx > 0 && prev !== 0 ? (delta / prev) * 100 : 0;
      return {
        ...point,
        label: String(point.date).slice(-5),
        delta,
        deltaPct,
      };
    });
  }, [data.portfolioSeries]);
  const weeklyNet = weeklySeries.length > 1 ? weeklySeries[weeklySeries.length - 1].value - weeklySeries[0].value : 0;
  const weeklyNetPct = weeklySeries.length > 1 && weeklySeries[0].value !== 0 ? (weeklyNet / weeklySeries[0].value) * 100 : 0;
  const allocationRows = useMemo(() => {
    const total = data.portfolioValue || 1;
    return data.holdings
      .map((h) => {
        const px = holdingPx(h);
        const av = holdingAvg(h);
        const value = h.value ?? h.quantity * px;
        const pnl = h.pnl ?? (px - av) * h.quantity;
        const weightPct = h.weight_pct ?? (value / total) * 100;
        return { ...h, value, pnl, weightPct };
      })
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  }, [data.holdings, data.portfolioValue]);

  const coachNarrative = useMemo(() => {
    const topWeight = allocationRows[0]?.weightPct ?? 0;
    const tradeCount = data.trades.length;
    const risk = data.coach.riskScore;
    const discipline = data.coach.disciplineScore;
    const diversification = data.coach.diversificationScore;
    const patience = Math.max(100 - tradeCount * 5, 40);

    const riskText = risk >= 75
      ? 'Risk iştahın yüksek; işlem yoğunluğu ve pozisyon boyutu daha agresif bir davranış örüntüsüne işaret ediyor.'
      : risk >= 55
        ? 'Risk iştahın dengeli-orta seviyede; hızlı karar ile kontrollü yaklaşım arasında bir çizgi görünüyor.'
        : 'Risk iştahın daha temkinli; nakit tamponu ve sakin pozisyonlama öne çıkıyor.';

    const disciplineText = discipline >= 75
      ? 'Disiplin tarafın güçlü; planlı giriş, düzenli takip ve duygusal kontrol öne çıkıyor.'
      : discipline >= 50
        ? 'Disiplinin orta seviyede; planlılık var ama karar hızını biraz daha standardize etmek faydalı olabilir.'
        : 'Disiplin tarafı geliştirmeye açık; işlem öncesi kontrol listesi ve bekleme kuralı işe yarar.';

    const patienceText = patience >= 75
      ? 'Sabır tarafın güçlü; kısa vadeli tepki yerine daha uzun ufuklu davranış sergiliyorsun.'
      : patience >= 50
        ? 'Sabır orta seviyede; bazen erken tepki, bazen bekleme davranışı görünüyor.'
        : 'Sabır düşük görünüyor; acele karar yerine daha net bir bekleme rutini gerekir.';

    const balanceText = diversification >= 75 || topWeight < 35
      ? 'Denge iyi; sektör ve pozisyon dağılımı portföyü daha dayanıklı hale getiriyor.'
      : diversification >= 50
        ? 'Denge kabul edilebilir; ancak birkaç sektörün ağırlığı artarsa risk dağılımı güçlenir.'
        : 'Denge geliştirmeye açık; tek varlık ya da tek sektör yoğunluğu dikkat çekiyor.';

    return { riskText, disciplineText, patienceText, balanceText, topWeight, tradeCount };
  }, [allocationRows, data.coach.disciplineScore, data.coach.diversificationScore, data.coach.riskScore, data.trades.length]);
  
  const enhancedRisk = useMemo(() => {
    const topWeight = allocationRows[0]?.weightPct ?? 0;
    const diversification = data.coach.diversificationScore ?? 50;
    const base = data.coach.riskScore ?? 50;
    const finalScore = Math.max(0, Math.min(100, Math.round(base * 0.6 + (100 - diversification) * 0.3 + topWeight * 0.1)));
    return finalScore;
  }, [data.coach, allocationRows]);

  useEffect(() => {
    if (currentSymbolIsBist && form.leverage !== 1) {
      setForm((f) => ({ ...f, leverage: 1 }));
    }
  }, [currentSymbolIsBist, form.leverage]);

  async function onTrade(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); setSub(true); setMsg('');
    const stock = mmap[form.symbol];
    const isBist = (stock?.exchange || 'BIST').toUpperCase() === 'BIST';
    const finalQuantity = isBist ? form.quantity : (form.amount / (stock?.price || 1));
    const payload = { symbol: form.symbol, side: form.side, quantity: finalQuantity, leverage: 1 };
    try {
      const r = await apiFetch(`${API}/api/trades`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      if(!r.ok) throw 0;
      setData(await r.json()); setMsg('İşlem kaydedildi.');
    } catch { setData(c=>localTrade(c,payload,mmap)); setMsg('Yerel demo modda işlendi.'); }
    finally { setSub(false); }
  }

  async function submitViopTrade(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setViopBusy(true);
    setMsg('');
    try {
      const r = await apiFetch(`${API}/api/viop/trades`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(viopForm),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.detail || 'VIOP islemi reddedildi');
      }
      setViop(await r.json());
      const dash = await apiFetch(`${API}/api/dashboard`);
      if (dash.ok) setData(await dash.json());
      setMsg('VIOP islemi sanal portfoye kaydedildi.');
    } catch (err: any) {
      setMsg(err.message || 'VIOP islemi kaydedilemedi.');
    } finally {
      setViopBusy(false);
    }
  }

  async function onRefresh() {
    setRef(true); setMsg('Güncelleniyor...');
    try {
      const r = await apiFetch(`${API}/api/market/refresh`,{method:'POST'});
      if(!r.ok) throw 0;
      await load(); setMsg('Piyasa güncellendi.');
    } catch { setMsg('Güncelleme başarısız.'); }
    finally { setRef(false); }
  }

  async function runAiStep() {
    setAiBusy(true);
    setMsg('');
    try {
      const r = await apiFetch(`${API}/api/ai-coach/step`, { method: 'POST' });
      if (!r.ok) throw new Error('step');
      const json = (await r.json()) as AiCoachPortfolioResponse;
      setAiPortfolio(json);
      setMsg('AI yatırımcı adımı tamamlandı.');
      const dash = await apiFetch(`${API}/api/dashboard`);
      if (dash.ok) setData(await dash.json());
    } catch {
      setMsg('AI adımı çalıştırılamadı (backend kapalı olabilir).');
    } finally {
      setAiBusy(false);
    }
  }

  async function runManualCoachAnalysis() {
    setManualCoachBusy(true);
    setMsg('');
    try {
      const r = await apiFetch(`${API}/api/ai-coach/analyze`, { method: 'POST' });
      if (!r.ok) throw new Error('coach');
      const json = (await r.json()) as ManualCoachReport;
      setManualCoach(json);
      setMsg(json.aiEnabled ? 'AI koç analizi tamamlandı.' : 'AI kullanılamadı; kural tabanlı analiz gösteriliyor.');
    } catch {
      setMsg('AI koç analizi çalıştırılamadı.');
    } finally {
      setManualCoachBusy(false);
    }
  }

  async function saveDisplayName(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = displayNameInput.trim();
    if (name.length < 2) return;
    setLbBusy(true);
    setMsg('');
    try {
      const r = await apiFetch(`${API}/api/session/display-name`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: name }),
      });
      if (!r.ok) throw 0;
      await load();
      setMsg('Görünen ad güncellendi.');
    } catch {
      setMsg('Ad kaydedilemedi (sunucu kapalı olabilir).');
    } finally {
      setLbBusy(false);
    }
  }

  async function refreshLeaderboardOnly(silent = false) {
    if (!silent) setLbBusy(true);
    try {
      const r = await apiFetch(`${API}/api/leaderboard?period=${lbPeriod}`);
      if (!r.ok) throw 0;
      const j = await r.json() as { entries: DashboardData['leaderboard'] };
      setData((d) => ({ ...d, leaderboard: j.entries }));
    } catch { /* ignore */ }
    finally {
      if (!silent) setLbBusy(false);
    }
  }

  async function toggleLbExpand(idx: number, item: any) {
    if (expandedLbIndex === idx) { setExpandedLbIndex(null); return; }
    setExpandedLbIndex(idx);
    if (!item.holdings || item.holdings.length === 0) {
      setLbFetching(s => ({ ...(s ?? {}), [idx]: true }));
      try {
        const r = await apiFetch(`${API}/api/leaderboard/portfolio?name=${encodeURIComponent(item.name)}&kind=${encodeURIComponent(item.kind ?? '')}`);
        if (r.ok) {
          const json = await r.json();
          setData(d => {
            const copy = { ...d } as any;
            copy.leaderboard = copy.leaderboard.map((it: any, ii: number) => ii === idx ? { ...it, ...json, holdings: json.holdings ?? json } : it);
            return copy;
          });
        }
      } catch (e) {
        // ignore
      } finally {
        setLbFetching(s => ({ ...(s ?? {}), [idx]: false }));
      }
    }
  }

  const navTo = (p:NavPage) => { setPage(p); setMob(false); };
  const ttStyle = { background:'#fff', border:'1px solid #e2e8f0', borderRadius:12, color:'#1e293b', boxShadow:'0 4px 12px rgba(0,0,0,0.08)' };

  function openStock(stock: StockItem) {
    // Toggle only the clicked stock (avoid affecting other cards in same row)
    setExpandedSymbols((prev) => {
      const next = new Set(prev);
      if (next.has(stock.symbol)) next.delete(stock.symbol);
      else next.add(stock.symbol);
      return next;
    });
    // Prefill for the opened stock (if global form usage existed, migrate to per-card prefill)
    setPrefillTrades((p) => ({ ...p, [stock.symbol]: { side: 'BUY', quantity: 1, amount: 0 } }));
  }

  function quickOpenForTrade(symbol: string, qty: number, side: 'BUY'|'SELL' = 'SELL') {
    // Prefill form and open the stock panel for quick trade from holdings
    const stock = mmap[symbol];
    setPrefillTrades((p) => ({ ...p, [symbol]: { side, quantity: Number(qty), amount: 0 } }));
    if (stock) {
      setPage('symbols');
      setTimeout(() => openStock(stock), 120);
    } else {
      setPage('symbols');
    }
  }

  function OrderPanel({ stock }: { stock: StockItem }) {
    const isBist = (stock.exchange || 'BIST').toUpperCase() === 'BIST';
    const asset = (stock.asset_class || 'equity').toUpperCase();
    const isUsd = !isBist && (stock.exchange?.toUpperCase() === 'NASDAQ' || stock.exchange?.toUpperCase() === 'CRYPTO' || asset.toLowerCase() === 'crypto' || stock.symbol.toUpperCase().startsWith('CRYPTO:'));
    const USD_TRY_RATE = 32.25;
    const formatUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
    const fmtPrice = (val: number) => isUsd ? formatUsd.format(val) : cur2.format(val);
    const tlEquivStr = (val: number) => isUsd ? ` (≈ ${cur2.format(val * USD_TRY_RATE)})` : '';

    const [localForm, setLocalForm] = useState<{ side: 'BUY'|'SELL'; quantity: number; amount: number; leverage: number }>({ side: 'BUY', quantity: 1, amount: 0, leverage: 1 });
    const [localSubmitting, setLocalSubmitting] = useState(false);
    const [symbolInsight, setSymbolInsight] = useState<any | null>(null);
    const [symbolInsightBusy, setSymbolInsightBusy] = useState(false);

    useEffect(() => {
      const p = prefillTrades[stock.symbol];
      if (p) {
        setLocalForm((f) => ({ ...f, side: p.side ?? f.side, quantity: p.quantity ?? f.quantity, amount: p.amount ?? f.amount }));
        setPrefillTrades((prev) => {
          const copy = { ...prev };
          delete copy[stock.symbol];
          return copy;
        });
      }
    }, [prefillTrades, stock.symbol]);

    const holding = data.holdings.find((hh: any) => hh.symbol === stock.symbol);
    const holdingQty = holding?.quantity ?? 0;
    const notional = isBist ? localForm.quantity * stock.price : localForm.amount;
    const margin = notional / (isBist ? 1 : localForm.leverage);
    const symbolTrades = data.trades.filter((t) => t.symbol === stock.symbol);

    async function onLocalTrade(e: FormEvent<HTMLFormElement>) {
      e.preventDefault();
      setLocalSubmitting(true);
      setMsg('');
      const finalQuantity = isBist ? localForm.quantity : (localForm.amount / (stock?.price || 1));
      const payload = { symbol: stock.symbol, side: localForm.side, quantity: finalQuantity, leverage: localForm.leverage };
      try {
        const r = await apiFetch(`${API}/api/trades`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        if (!r.ok) throw 0;
        setData(await r.json()); setMsg('İşlem kaydedildi.');
      } catch {
        setData(c => localTrade(c, payload, mmap)); setMsg('Yerel demo modda işlendi.');
      } finally { setLocalSubmitting(false); }
    }

    return (
      <div className="space-y-4">
        <form className="rounded-xl border border-arena-border p-3" onSubmit={onLocalTrade}>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase text-arena-textMuted">Yön</span>
              <select className="arena-input w-full" value={localForm.side} onChange={e => setLocalForm(f => ({ ...f, side: e.target.value as 'BUY'|'SELL' }))}>
                <option value="BUY">AL</option>
                <option value="SELL">SAT</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase text-arena-textMuted">
                {isBist ? 'Adet' : 'Tutar'}
              </span>
              {isBist ? (
                <input type="number" min="0.0001" step="0.0001" max="1000000" className="arena-input w-full" value={localForm.quantity} onChange={e => setLocalForm(f => ({ ...f, quantity: Number(e.target.value) }))} />
              ) : (
                <input type="number" min="1" step="0.01" max="10000000" className="arena-input w-full" value={localForm.amount} onChange={e => setLocalForm(f => ({ ...f, amount: Number(e.target.value) }))} />
              )}
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={(() => {
                  const finalQuantityPreview = isBist ? localForm.quantity : (localForm.amount / (stock?.price || 1));
                  const disabledBySell = localForm.side === 'SELL' && (holdingQty < finalQuantityPreview - 1e-9);
                  const disabledByBuy = localForm.side === 'BUY' && (!stock.price || stock.price <= 0);
                  return localSubmitting || disabledBySell || disabledByBuy;
                })()}
                title={(() => {
                  const finalQuantityPreview = isBist ? localForm.quantity : (localForm.amount / (stock?.price || 1));
                  if (localForm.side === 'SELL' && holdingQty < finalQuantityPreview - 1e-9) return 'Yeterli miktarınız yok';
                  if (localForm.side === 'BUY' && (!stock.price || stock.price <= 0)) return 'Bu sembol alınamıyor';
                  return undefined;
                })()}
                className={`arena-btn w-full ${localForm.side === 'BUY' ? 'arena-btn-primary' : 'bg-rose-600 text-white hover:bg-rose-700'}`}>
                {localSubmitting ? 'İşleniyor...' : localForm.side === 'BUY' ? 'Al' : 'Sat'}
              </button>
            </div>
            
            
            <span className="rounded-lg bg-arena-hoverBg px-2.5 py-2">Tutar: {fmtPrice(notional)}{tlEquivStr(notional)}</span>
            <span className="rounded-lg bg-arena-hoverBg px-2.5 py-2">Saat: {new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        </form>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-arena-text">Bu sembolde geçmiş işlemler</p>
            <div className="flex items-center gap-2">
              <span className="text-xs text-arena-textMuted">{symbolTrades.length} kayıt</span>
                <button
                type="button"
                onClick={async () => {
                  if (symbolInsightBusy) return;
                  setSymbolInsightBusy(true);
                  setMsg('');
                  try {
                    const r = await apiFetch(`${API}/api/ai-coach/analyze-symbol`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ symbol: stock.symbol }),
                    });
                    if (!r.ok) throw new Error('symbol');
                    const j = await r.json();
                    setSymbolInsight(j);
                  } catch (e) {
                    setMsg('Sembol analizi alınamadı.');
                  } finally {
                    setSymbolInsightBusy(false);
                  }
                }}
                disabled={symbolInsightBusy}
                className="arena-btn text-xs bg-gradient-to-r from-indigo-600 to-blue-600 text-white hover:from-indigo-700 hover:to-blue-700"
              >
                {symbolInsightBusy ? 'Analiz ediliyor...' : 'AI Analiz Et'}
              </button>
            </div>
          </div>
          {symbolTrades.length ? (
            <div className="space-y-2">
              {symbolTrades.slice(0, 5).map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-arena-border px-3 py-2 text-xs">
                  <span className={`font-semibold ${t.side === 'BUY' ? 'text-arena-success' : 'text-arena-danger'}`}>{t.side === 'BUY' ? 'AL' : 'SAT'}</span>
                  <span>{num.format(t.quantity)} adet</span>
                  <span>{fmtPrice(t.price)}</span>
                  <span className="text-arena-textMuted">{t.timestamp}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-arena-border p-3 text-xs text-arena-textMuted">Bu sembol için henüz işlem yok.</p>
          )}
          {symbolInsight && (
            <div className="mt-3 rounded-lg border border-arena-border bg-white p-3 text-sm">
              <p className="font-semibold mb-1">AI Analizi</p>
              <p className="text-xs text-arena-textMuted mb-2">Duyarlılık: {symbolInsight.sentiment ?? '—'}</p>
              <p className="text-sm text-arena-textSecondary">{symbolInsight.insight}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  function renderMarketCard(stock: StockItem) {
    const expanded = expandedSymbols.has(stock.symbol);
    return (
      <MarketCard key={stock.symbol} stock={stock} expanded={expanded} onToggle={() => openStock(stock)}>
        <OrderPanel stock={stock} />
      </MarketCard>
    );
  }

  function renderPageContent() {
    if (page === 'crypto') return <div className="p-6 lg:p-8 max-w-screen-xl mx-auto animate-fade-in"><CryptoTrade /></div>;

    if (page === 'news') return (
      <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
        <h2 className="text-2xl font-bold text-arena-text">Piyasa Haberleri</h2>
        <NewsFeed />
      </div>
    );

    if (page === 'symbols') return (
      <div className="p-4 lg:p-8 max-w-screen-xl mx-auto space-y-6 animate-fade-in">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-arena-text">Piyasalar</h2>
            <p className="mt-1 text-sm text-arena-textSecondary">
              {marketFiltered.length} eşleşen sembol
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:max-w-2xl sm:flex-row">
            <label className="block flex-1">
              <span className="sr-only">Ara</span>
              <input
                type="search"
                placeholder="Örn. THYAO, banka, enerji..."
                className="arena-input w-full"
                value={marketQuery}
                onChange={(e) => setMarketQuery(e.target.value)}
              />
            </label>
            <label className="block sm:w-52">
              <span className="sr-only">Sırala</span>
              <select className="arena-input w-full" value={marketSort} onChange={(e) => setMarketSort(e.target.value as MarketSortKey)}>
                {marketSortOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(['all', ...marketCategoryOrder] as MarketCategoryKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveMarketCategory(key)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeMarketCategory === key
                  ? 'border-arena-primary bg-arena-primary text-white'
                  : 'border-arena-border bg-white text-arena-textSecondary hover:bg-arena-hoverBg'
              }`}
            >
              {marketCategoryTitles[key]} ({marketCategoryCounts[key]})
            </button>
          ))}
        </div>
        <div className="space-y-8">
          {marketGroups.map(({ key, rows }) => (
            <MarketCategoryBlock
              key={key}
              title={marketCategoryTitles[key]}
              subtitle={marketCategorySubtitles[key]}
              rows={rows}
              renderCard={renderMarketCard}
              limit={key === 'bist' ? 240 : 120}
            />
          ))}
        </div>
      </div>
    );

    if ((page as string) === 'lists') return (
      <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
        <h2 className="text-2xl font-bold text-arena-text">Kişisel ve Tematik Listeler</h2>
        <p className="text-sm text-arena-textSecondary">Sektör bazlı özel hisse takip listeleri.</p>
        <div className="grid gap-6 md:grid-cols-3">
          <Panel title="BIST 30 Benzeri" subtitle="En yüksek hacimli şirketler" icon={<ListOrdered className="h-5 w-5" />}>
             <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                {featuredMarket.slice(0,30).map(s => <MarketCard key={s.symbol} stock={s} />)}
             </div>
          </Panel>
          <Panel title="Bankacılık Sektörü" subtitle="BIST Banka Endeksi" icon={<ListOrdered className="h-5 w-5" />}>
             <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                {data.market.filter(s => s.sector.includes('Bank') || s.sector.includes('Finans')).map(s => <MarketCard key={s.symbol} stock={s} />)}
             </div>
          </Panel>
          <Panel title="Enerji ve Sanayi" subtitle="Ağır sanayi hisseleri" icon={<ListOrdered className="h-5 w-5" />}>
             <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                {data.market.filter(s => s.sector.includes('Enerji') || s.sector.includes('Sanayi') || s.sector.includes('Çelik')).map(s => <MarketCard key={s.symbol} stock={s} />)}
             </div>
          </Panel>
        </div>
      </div>
    );

    if (page === 'academy') return <Academy />;

    if (page === 'suitability') return <SuitabilityTest data={data} onBack={() => setPage('dashboard')} />;

    if (page === 'viop') {
      const contracts = viop?.contracts ?? [];
      const selected = contracts.find((c: any) => c.symbol === viopForm.symbol) ?? contracts[0];
      return (
        <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-arena-text">VIOP</h2>
              <p className="mt-1 max-w-3xl text-sm text-arena-textSecondary">
                BIST spot islemleri 1x kalir; kaldirac etkisi VIOP vadeli sozlesmelerindeki baslangic teminati ile olusur.
                Canli VIOP kotasyonu olmadiginda fiyatlar spot veriden teorik hesaplanir ve simule edilir.
              </p>
            </div>
            <button type="button" onClick={() => apiFetch(`${API}/api/viop`).then(r => r.json()).then(setViop)} className="arena-btn arena-btn-ghost text-xs">
              Yenile
            </button>
          </div>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard title="VIOP nakit" value={cur.format(viop?.cash ?? data.cash)} subtitle="Teminat disi sanal bakiye" accent="bg-arena-primary" icon={<Wallet className="h-5 w-5" />} />
            <MetricCard title="Kullanilan teminat" value={cur.format(viop?.marginUsed ?? 0)} subtitle="Baslangic teminati" accent="bg-arena-amber" icon={<ShieldCheck className="h-5 w-5" />} />
            <MetricCard title="Acik P/Z" value={cur.format(viop?.unrealizedPnl ?? 0)} subtitle="Teorik uzlasma fiyatina gore" accent="bg-arena-secondary" icon={<Activity className="h-5 w-5" />} />
            <MetricCard title="VIOP ozkaynak" value={cur.format(viop?.equity ?? data.cash)} subtitle="Nakit + teminat + acik P/Z" accent="bg-arena-success" icon={<TrendingUp className="h-5 w-5" />} />
          </section>

          <section className="grid gap-6 xl:grid-cols-12">
            <Panel className="xl:col-span-5" title="Vadeli islem emri" subtitle="Long, short veya pozisyon kapat" icon={<CircleDollarSign className="h-5 w-5" />}>
              <form className="space-y-4" onSubmit={submitViopTrade}>
                <label className="block">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-arena-textMuted mb-1.5">Sozlesme</span>
                  <select className="arena-input" value={viopForm.symbol || selected?.symbol || ''} onChange={e => setViopForm(f => ({ ...f, symbol: e.target.value }))}>
                    {contracts.map((c: any) => (
                      <option key={c.symbol} value={c.symbol}>{c.symbol} - {c.name}</option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-arena-textMuted mb-1.5">Yon</span>
                    <select className="arena-input" value={viopForm.side} onChange={e => setViopForm(f => ({ ...f, side: e.target.value as any }))}>
                      <option value="LONG">Long</option>
                      <option value="SHORT">Short</option>
                      <option value="CLOSE">Kapat</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-arena-textMuted mb-1.5">Kontrat</span>
                    <input type="number" min="1" max="1000" className="arena-input" value={viopForm.contracts} onChange={e => setViopForm(f => ({ ...f, contracts: Number(e.target.value) }))} />
                  </label>
                </div>
                {selected && (
                  <div className="rounded-xl border border-arena-border bg-arena-hoverBg p-3 text-sm text-arena-textSecondary">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <span>Teorik fiyat: <b className="text-arena-text">{cur2.format(selected.quote)}</b></span>
                      <span>Sozlesme buyuklugu: <b className="text-arena-text">{num.format(selected.multiplier)}</b></span>
                      <span>Baslangic teminati: <b className="text-arena-text">{cur.format(selected.initialMargin * viopForm.contracts)}</b></span>
                      <span>Yaklasik kaldirac: <b className="text-arena-text">{selected.impliedLeverage}x</b></span>
                    </div>
                  </div>
                )}
                <button type="submit" disabled={viopBusy || !selected} className="arena-btn arena-btn-primary w-full">
                  {viopBusy ? 'Isleniyor...' : 'VIOP islemini kaydet'}
                </button>
              </form>
              {msg && page === 'viop' && <p className="mt-3 text-sm text-arena-textSecondary">{msg}</p>}
            </Panel>

            <Panel className="xl:col-span-7" title="VIOP sozlesmeleri" subtitle="Resmi urun yapisina uygun egitim evreni" icon={<ListOrdered className="h-5 w-5" />}>
              <div className="grid gap-3 md:grid-cols-2">
                {contracts.map((c: any) => (
                  <button key={c.symbol} type="button" onClick={() => setViopForm(f => ({ ...f, symbol: c.symbol }))} className={`arena-card p-4 text-left transition ${viopForm.symbol === c.symbol ? '!border-arena-primary !shadow-cardHover' : ''}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-arena-text">{c.symbol}</p>
                        <p className="text-xs text-arena-textMuted">{c.name} - vade {c.expiry}</p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">VIOP</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-arena-textSecondary">
                      <span>Dayanak: {c.underlying}</span>
                      <span>Carpan: {num.format(c.multiplier)}</span>
                      <span>Deger: {cur.format(c.contractValue)}</span>
                      <span>Teminat: {cur.format(c.initialMargin)}</span>
                    </div>
                  </button>
                ))}
              </div>
            </Panel>
          </section>

          <section className="grid gap-6 xl:grid-cols-2">
            <Panel title="Acik VIOP pozisyonlari" subtitle="Teminat ve acik P/Z" icon={<Target className="h-5 w-5" />}>
              {viop?.positions?.length ? (
                <div className="space-y-2">
                  {viop.positions.map((p: any) => (
                    <div key={p.symbol} className="rounded-xl border border-arena-border p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <b>{p.symbol}</b>
                        <span className={p.side === 'LONG' ? 'text-arena-success' : 'text-arena-danger'}>{p.side} x{p.contracts}</span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-arena-textMuted">
                        <span>Giris: {cur2.format(p.entryPrice)}</span>
                        <span>Guncel: {cur2.format(p.currentPrice)}</span>
                        <span>Teminat: {cur.format(p.marginUsed)}</span>
                        <span>P/Z: {cur.format(p.unrealizedPnl)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-arena-textMuted">Acik VIOP pozisyonu yok.</p>}
            </Panel>
            <Panel title="VIOP islem gecmisi" subtitle="Son emirler" icon={<Flame className="h-5 w-5" />}>
              {viop?.trades?.length ? (
                <div className="space-y-2">
                  {viop.trades.map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between rounded-xl border border-arena-border px-3 py-2 text-sm">
                      <span className="font-semibold">{t.symbol}</span>
                      <span>{t.side} x{t.contracts}</span>
                      <span>{cur2.format(t.price)}</span>
                      <span className="text-xs text-arena-textMuted">{t.timestamp}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-arena-textMuted">Henüz VIOP islemi yok.</p>}
            </Panel>
          </section>
        </div>
      );
    }

    if (page === 'warrants') return (
      <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
        <h2 className="text-2xl font-bold text-arena-text">Varant Piyasası</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {warrants.map(w => (
            <div key={w.symbol} className="arena-card p-4 hover:border-arena-primary/30 transition-colors">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-lg text-arena-text">{w.symbol}</h3>
                  <p className="text-xs text-arena-textMuted">{w.name}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`px-2 py-1 text-xs font-bold rounded-full ${w.type === 'CALL' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>{w.type}</span>
                  {w.source && (
                    <span className={`px-2 py-1 text-[10px] font-semibold rounded-full ${w.source === 'live' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-700'}`}>
                      {w.source === 'live' ? 'Canlı dayanak' : 'Sentetik dayanak'}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-4 flex justify-between items-end gap-3">
                <div>
                  <p className="text-xs text-arena-textMuted">Dayanak: {w.underlying}</p>
                  {w.underlyingPrice != null && <p className="text-xs text-arena-textMuted">Dayanak fiyat: {cur2.format(w.underlyingPrice)}</p>}
                  {w.underlyingChangePct != null && <p className={`text-xs font-semibold ${w.underlyingChangePct >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>{w.underlyingChangePct >= 0 ? '+' : ''}{w.underlyingChangePct}%</p>}
                  <p className="text-xs text-arena-textMuted">Kullanım: {cur2.format(w.strike)}</p>
                  <p className="text-xs text-arena-textMuted">Vade: {w.expiry}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-lg">{cur2.format(w.price)}</p>
                  <p className={`text-sm font-bold ${w.changePct >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>{w.changePct >= 0 ? '+' : ''}{w.changePct}%</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );


    if (page === 'market') return (
      <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-arena-text">Piyasa Ekranı</h2>
            <p className="mt-1 text-sm text-arena-textSecondary">
              {data.market.length} hisse
              {data.marketMeta?.apiSymbols != null ? ` · İş Yatırım canlı: ${data.marketMeta.apiSymbols}` : ''}
              · {marketUpdateLabel}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:max-w-2xl sm:flex-row">
            <label className="block flex-1">
              <span className="sr-only">Ara</span>
              <input
                type="search"
                placeholder="Örn. THYAO, banka, enerji..."
                className="arena-input w-full"
                value={marketQuery}
                onChange={(e) => setMarketQuery(e.target.value)}
              />
            </label>
            <label className="block sm:w-52">
              <span className="sr-only">Sırala</span>
              <select className="arena-input w-full" value={marketSort} onChange={(e) => setMarketSort(e.target.value as MarketSortKey)}>
                {marketSortOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        {hasLiveMarketWarning && (
          <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
            <span>Canlı piyasa verileri şu anda sınırlı olabilir; bilgiler güncel olmayabilir. {marketUpdateLabel}.</span>
            <button type="button" onClick={onRefresh} disabled={ref} className="arena-btn bg-white text-amber-900 border border-amber-200 text-xs hover:bg-amber-100">
              {ref ? 'Güncelleniyor...' : 'Güncelle'}
            </button>
          </div>
        )}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(['all', ...marketCategoryOrder] as MarketCategoryKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveMarketCategory(key)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeMarketCategory === key
                  ? 'border-arena-primary bg-arena-primary text-white'
                  : 'border-arena-border bg-white text-arena-textSecondary hover:bg-arena-hoverBg'
              }`}
            >
              {marketCategoryTitles[key]} ({marketCategoryCounts[key]})
            </button>
          ))}
        </div>
        <section className="grid gap-6 xl:grid-cols-12">
          <Panel className="xl:col-span-8" title="Varlık kategorileri" subtitle={`${marketFiltered.length} eşleşme`} icon={<Users className="h-5 w-5" />}>
            <div className="max-h-[720px] space-y-8 overflow-y-auto pr-2 custom-scrollbar">
              {marketGroups.map(({ key, rows }) => (
                <MarketCategoryBlock
                  key={key}
                  title={marketCategoryTitles[key]}
                  subtitle={marketCategorySubtitles[key]}
                  rows={rows}
                  renderCard={renderMarketCard}
                  limit={key === 'bist' ? 160 : 80}
                />
              ))}
            </div>
          </Panel>
          <div className="xl:col-span-4 space-y-6">
            <Panel
              title="Yatırım fonları (TEFAS)"
              subtitle={
                fundsLoading
                  ? 'Yükleniyor…'
                  : fundsMeta.error
                    ? fundsMeta.error
                    : `${funds.length} fon · ${fundsMeta.source === 'tefas' ? 'Canlı günlük fiyat' : fundsMeta.source ?? '—'}`
              }
              icon={<Banknote className="h-5 w-5" />}
            >
              <div className="max-h-[340px] overflow-y-auto pr-2 custom-scrollbar space-y-2 text-sm">
                {!funds.length && !fundsLoading ? (
                  <p className="text-xs text-arena-textMuted leading-relaxed">
                    Fon listesi boş. TEFAS bazen ağ engeline takılabilir; yerel ağdan tekrar deneyin veya{' '}
                    <code className="rounded bg-slate-100 px-1">pip install tefas-client</code> kurulumunu doğrulayın.
                  </p>
                ) : (
                  funds.map((f) => (
                    <div
                      key={f.code}
                      className="flex items-center justify-between gap-3 rounded-xl border border-arena-border px-3 py-2.5 hover:bg-arena-hoverBg"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-arena-text">{f.code}</p>
                        <p className="truncate text-xs text-arena-textMuted">{f.name}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-display text-sm font-bold text-arena-text">{cur2.format(f.price)}</p>
                        {f.marketCap != null && (
                          <p className="text-[10px] text-arena-textMuted">Fon büyüklüğü (TL)</p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Panel>
          </div>
        </section>
      </div>
    );

    if (page === 'portfolio') return (
      <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
        <header className="rounded-3xl border border-arena-border bg-gradient-to-br from-white via-slate-50 to-indigo-50 p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-arena-primary">Portföy Kontrol Merkezi</p>
              <h2 className="mt-2 font-display text-3xl font-bold text-arena-text">Portföy Performansı ve Dağılımı</h2>
              <p className="mt-2 text-sm text-arena-textSecondary">Ağırlıklar, performans grafikleri, pozisyon detayı ve hızlı al/sat tek ekranda.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4 lg:min-w-[460px]">
              <div className="rounded-xl border border-arena-border bg-white px-3 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-arena-textMuted">Toplam Değer</p>
                <p className="mt-1 font-display text-lg font-bold text-arena-text">{cur.format(data.portfolioValue)}</p>
              </div>
              <div className="rounded-xl border border-arena-border bg-white px-3 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-arena-textMuted">Haftalık Değişim</p>
                <p className={`mt-1 font-display text-lg font-bold ${weeklyNet >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>{weeklyNet >= 0 ? '+' : ''}{cur.format(weeklyNet)}</p>
              </div>
              <div className="rounded-xl border border-arena-border bg-white px-3 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-arena-textMuted">Haftalık %</p>
                <p className={`mt-1 font-display text-lg font-bold ${weeklyNetPct >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>{weeklyNetPct >= 0 ? '+' : ''}{weeklyNetPct.toFixed(2)}%</p>
              </div>
              <div className="rounded-xl border border-arena-border bg-white px-3 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-arena-textMuted">Nakit Oranı</p>
                <p className="mt-1 font-display text-lg font-bold text-arena-text">{cashRatio.toFixed(1)}%</p>
              </div>
            </div>
          </div>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard title="Portföy Değeri" value={cur.format(data.portfolioValue)} subtitle={`Nakit: ${cur.format(data.cash)}`} accent="bg-arena-primary" icon={<Wallet className="h-5 w-5" />} />
          <MetricCard title="Toplam Kâr/Zarar" value={`${data.pnl>=0?'+':''}${cur.format(data.pnl)}`} subtitle={`${pChange>=0?'Pozitif':'Negatif'} toplam getiri`} accent="bg-arena-success" icon={<TrendingUp className="h-5 w-5" />} />
          <MetricCard title="Pozisyon Sayısı" value={String(data.holdings.length)} subtitle={`${data.trades.length} işlem kaydı`} accent="bg-arena-secondary" icon={<ChartColumnBig className="h-5 w-5" />} />
          <MetricCard title="Dağılım Düzeyi" value={`${buildPie(data.holdings).length}`} subtitle="Aktif varlık kategorisi" accent="bg-arena-amber" icon={<Coins className="h-5 w-5" />} />
        </section>

        <section className="grid gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8 space-y-6">
            <Panel title="Portföy Performansı" subtitle="Haftalık ve toplam değer eğrisi" icon={<TrendingUp className="h-5 w-5" />}>
              <div className="h-[300px]">
                <ResponsiveContainer>
                  <AreaChart data={data.portfolioSeries}>
                    <defs>
                      <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                    <Tooltip contentStyle={ttStyle} formatter={(v: number) => [cur.format(v), 'Portföy Değeri']} />
                    <Area type="monotone" dataKey="value" stroke="#4f46e5" fill="url(#pg)" strokeWidth={2.5} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {weeklySeries.slice(-4).map((point) => (
                  <div key={`wk-${point.date}`} className="rounded-xl border border-arena-border bg-white px-3 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-arena-textMuted">{point.label}</p>
                    <p className="mt-1 text-sm font-semibold text-arena-text">{cur.format(point.value)}</p>
                    <p className={`text-xs font-semibold ${point.delta >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>
                      {point.delta >= 0 ? '+' : ''}{cur.format(point.delta)} ({point.deltaPct >= 0 ? '+' : ''}{point.deltaPct.toFixed(2)}%)
                    </p>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title="Pozisyon Detayı" subtitle="Bilgi kartları ve hızlı al/sat" icon={<Target className="h-5 w-5" />}>
              {allocationRows.length === 0 ? (
                <p className="text-sm text-arena-textMuted">Henüz pozisyon yok. İşlem ekranından sanal alım yapabilirsiniz.</p>
              ) : (
                <div className="grid gap-3 lg:grid-cols-2">
                  {allocationRows.map((h) => {
                    const px = holdingPx(h);
                    const av = holdingAvg(h);
                    const pnlPct = av * h.quantity > 0 ? (h.pnl / (av * h.quantity)) * 100 : 0;
                    const dch = h.day_change_pct;
                    return (
                      <article key={`pos-card-${h.symbol}`} className="rounded-2xl border border-arena-border bg-white p-4 shadow-sm transition hover:shadow-md hover:border-arena-primary/30">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-base font-bold text-arena-text">{h.symbol}</p>
                            <p className="text-xs text-arena-textMuted">{h.sector ?? '—'} · {num.format(h.quantity)} adet</p>
                          </div>
                          <div className="text-right">
                            <p className="font-display text-lg font-bold text-arena-text">{cur.format(h.value)}</p>
                            <p className={`text-xs font-semibold ${h.pnl >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>{h.pnl >= 0 ? '+' : ''}{cur.format(h.pnl)}</p>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                          <span className="rounded-lg bg-arena-hoverBg px-2.5 py-2 text-arena-textSecondary">Ağırlık: {h.weightPct.toFixed(1)}%</span>
                          <span className="rounded-lg bg-arena-hoverBg px-2.5 py-2 text-arena-textSecondary">Güncel: {cur2.format(px)}</span>
                          <span className={`rounded-lg px-2.5 py-2 font-semibold ${dch != null && dch >= 0 ? 'bg-emerald-50 text-emerald-700' : dch != null ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-500'}`}>
                            Gün %: {dch != null && !Number.isNaN(dch) ? `${dch >= 0 ? '+' : ''}${dch.toFixed(2)}%` : '—'}
                          </span>
                          <span className={`rounded-lg px-2.5 py-2 font-semibold ${pnlPct >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                            K/Z %: {pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%
                          </span>
                        </div>

                        <div className="mt-3">
                          <div className="mb-1 flex items-center justify-between text-[11px] text-arena-textMuted">
                            <span>Pozisyon ağırlığı</span>
                            <span>{h.weightPct.toFixed(1)}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100">
                            <div className="h-1.5 rounded-full bg-arena-primary" style={{ width: `${Math.min(100, h.weightPct)}%` }} />
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2">
                          <button onClick={() => quickOpenForTrade(h.symbol, h.quantity, 'BUY')} className="arena-btn w-full justify-center bg-green-50 text-green-700 border-green-100 hover:bg-green-100">
                            Hızlı Al
                          </button>
                          <button onClick={() => quickOpenForTrade(h.symbol, h.quantity, 'SELL')} disabled={!h.quantity || h.quantity <= 0} className="arena-btn w-full justify-center bg-rose-50 text-rose-700 border-rose-100 hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed">
                            Hızlı Sat
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </Panel>
          </div>

          <div className="xl:col-span-4 space-y-6">
            <Panel title="Ağırlık Dağılımı" subtitle="Varlık oranları ve yoğunluk" icon={<Target className="h-5 w-5" />}>
              <div className="h-[220px]">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={buildPie(data.holdings)} dataKey="value" nameKey="name" innerRadius={62} outerRadius={90} paddingAngle={3}>
                      {buildPie(data.holdings).map((e, i) => <Cell key={e.name} fill={pieColors[i % pieColors.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={ttStyle} formatter={(v: number) => `${v.toFixed(1)}%`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-2">
                {buildPie(data.holdings).slice(0, 6).map((e, i) => (
                  <div key={e.name} className="rounded-lg border border-arena-border px-3 py-2">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-arena-textSecondary"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pieColors[i % pieColors.length] }} />{e.name}</span>
                      <span className="font-semibold text-arena-text">{e.value.toFixed(1)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100">
                      <div className="h-1.5 rounded-full" style={{ width: `${Math.min(100, e.value)}%`, backgroundColor: pieColors[i % pieColors.length] }} />
                    </div>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title="Portföy Notları" subtitle="Hızlı yorum ve işlem rehberi" icon={<Activity className="h-5 w-5" />}>
              <div className="space-y-2 text-sm">
                <div className="rounded-xl border border-arena-border bg-white p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">Haftalık Özet</p>
                  <p className={`mt-1 font-semibold ${weeklyNet >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>
                    Son 7 günde {weeklyNet >= 0 ? '+' : ''}{cur.format(weeklyNet)} ({weeklyNetPct >= 0 ? '+' : ''}{weeklyNetPct.toFixed(2)}%)
                  </p>
                </div>
                <div className="rounded-xl border border-arena-border bg-white p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">İşlem İpucu</p>
                  <p className="mt-1 text-arena-textSecondary">Her karttaki Hızlı Al/Hızlı Sat tuşu sizi doğrudan piyasa kartındaki işlem alanına götürür.</p>
                </div>
              </div>
            </Panel>
          </div>
        </section>
      </div>
    );

    if (page === 'leaderboard') {
      const topRows = data.leaderboard.slice(0, 5);
      const podiumRows = data.leaderboard.slice(0, 3);
      const returnChart = topRows.map((row) => ({ name: row.name.replace(' Model Portfoy', ''), getiri: row.returnPct, disiplin: row.disciplineScore }));
      const modelCount = data.leaderboard.filter((row) => row.kind === 'model').length;
      const activePeriod = leaderboardPeriods.find((p) => p.value === lbPeriod) ?? leaderboardPeriods[0];
      const leader = data.leaderboard[0];
      const summaryCards = [
        { title: 'Lider', value: leader?.name ?? '-', subtitle: `${leader?.returnPct ?? 0}% getiri`, accent: 'bg-arena-primary', icon: <Trophy className="h-5 w-5" /> },
        { title: 'Model', value: String(modelCount), subtitle: 'Kurum portfoyleri', accent: 'bg-sky-600', icon: <Building2 className="h-5 w-5" /> },
        { title: 'Donem', value: activePeriod.label, subtitle: activePeriod.subtitle, accent: 'bg-arena-amber', icon: <CalendarDays className="h-5 w-5" /> },
        { title: 'Seffaflik', value: 'Tam', subtitle: 'Pozisyon detayi', accent: 'bg-arena-success', icon: <Eye className="h-5 w-5" /> },
      ];

      return (
      <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
        <header className="leaderboard-hero">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-arena-border bg-white px-3 py-1 text-xs font-semibold text-arena-textSecondary">
              <Trophy className="h-3.5 w-3.5 text-arena-primary" />
              Profesyonel liderlik merkezi
            </div>
            <h2 className="mt-3 font-display text-3xl font-bold text-arena-text">Liderlik Tablosu</h2>
            <p className="mt-1 max-w-3xl text-sm text-arena-textSecondary">
              Kullanici portfoyleri, AI simulasyonu ve sirket model portfoyleri ayni tabloda; acik pozisyonlar, kapanan islemler ve disiplin metrikleri seffaf bicimde izlenir.
            </p>
          </div>
          <div className="leaderboard-summary-grid">
            {summaryCards.map((card) => (
              <div key={card.title} className="leaderboard-summary-card">
                <span className={`leaderboard-summary-accent ${card.accent}`} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">{card.title}</p>
                  <p className="mt-2 truncate font-display text-2xl font-bold leading-tight text-arena-text" title={card.value}>{card.value}</p>
                  <p className="mt-1 text-sm leading-snug text-arena-textSecondary">{card.subtitle}</p>
                </div>
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-arena-primaryLight text-arena-primary">
                  {card.icon}
                </div>
              </div>
            ))}
          </div>
        </header>
        <Panel title="Arena sıralaması" subtitle="Getiri % (sanal) · disiplin özeti" icon={<Trophy className="h-5 w-5" />}>
          <div className="mb-5 inline-grid grid-cols-2 gap-2 rounded-xl border border-arena-border bg-arena-hoverBg p-1 sm:flex">
            {leaderboardPeriods.map((period) => (
              <button
                key={period.value}
                type="button"
                onClick={() => setLbPeriod(period.value)}
                className={`rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  lbPeriod === period.value ? 'bg-white text-arena-primary shadow-sm' : 'text-arena-textMuted hover:bg-white/70 hover:text-arena-text'
                }`}
              >
                <span className="block">{period.label}</span>
                <span className="block text-[10px] font-medium opacity-75">{period.subtitle}</span>
              </button>
            ))}
          </div>
          <form className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={saveDisplayName}>
            <label className="flex-1 block">
              <span className="block text-xs font-semibold uppercase tracking-wider text-arena-textMuted mb-1.5">Görünen ad</span>
              <input
                className="arena-input w-full"
                placeholder="Örn. EmreQuant"
                value={displayNameInput}
                onChange={(e) => setDisplayNameInput(e.target.value)}
                maxLength={32}
              />
            </label>
            <button type="submit" disabled={lbBusy} className="arena-btn arena-btn-primary whitespace-nowrap">
              {lbBusy ? 'Kaydediliyor…' : 'Adı kaydet'}
            </button>
            <button type="button" onClick={() => refreshLeaderboardOnly()} disabled={lbBusy} className="arena-btn arena-btn-ghost whitespace-nowrap">
              Tabloyu yenile
            </button>
          </form>
          <div className="mb-6 grid gap-4 xl:grid-cols-5">
            <div className="rounded-xl border border-arena-border bg-white p-4 xl:col-span-2">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-arena-text">Ilk 5 performans</p>
                  <p className="text-xs text-arena-textMuted">Getiri ve disiplin birlikte izlenir</p>
                </div>
                <ChartColumnBig className="h-5 w-5 text-arena-primary" />
              </div>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={returnChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={ttStyle} />
                    <Legend />
                    <Line type="monotone" dataKey="getiri" stroke="#16a34a" strokeWidth={3} dot={{ r: 3 }} name="Getiri %" />
                    <Line type="monotone" dataKey="disiplin" stroke="#4f46e5" strokeWidth={2} dot={false} name="Disiplin" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-xl border border-arena-border bg-white p-4 xl:col-span-3">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-arena-text">Ilk 3 degerlendirme</p>
                  <p className="text-xs text-arena-textMuted">Liderler getiri, disiplin ve islem yogunlugu ile birlikte okunur</p>
                </div>
                <Trophy className="h-5 w-5 text-arena-primary" />
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                {podiumRows.map((row, pidx) => {
                  const tone = pidx === 0 ? 'border-violet-200 bg-violet-50/70' : pidx === 1 ? 'border-amber-200 bg-amber-50/70' : 'border-slate-200 bg-slate-50';
                  const label = row.returnPct >= 12 ? 'Agresif liderlik' : row.disciplineScore >= 90 ? 'Disiplinli kalite' : row.kind === 'model' ? 'Model portfoy istikrari' : 'Takip listesi';
                  return (
                    <button
                      key={`podium-${row.rank}-${row.name}`}
                      type="button"
                      onClick={() => toggleLbExpand(data.leaderboard.findIndex((item) => item.name === row.name && item.kind === row.kind), row)}
                      className={`rounded-xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm ${tone}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="grid h-9 w-9 place-items-center rounded-lg bg-white text-sm font-bold text-arena-text shadow-sm">#{row.rank}</span>
                        <span className={`text-sm font-bold ${row.returnPct >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>{row.returnPct >= 0 ? '+' : ''}{row.returnPct}%</span>
                      </div>
                      <p className="mt-3 truncate text-sm font-bold text-arena-text">{row.name}</p>
                      <p className="mt-1 text-xs font-semibold text-arena-primary">{label}</p>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-white/80 p-2">
                          <p className="text-arena-textMuted">Disiplin</p>
                          <p className="font-bold text-arena-text">{row.disciplineScore}</p>
                        </div>
                        <div className="rounded-lg bg-white/80 p-2">
                          <p className="text-arena-textMuted">Donem K/Z</p>
                          <p className={`font-bold ${(row.periodPnl ?? 0) >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>{cur.format(row.periodPnl ?? 0)}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="space-y-3">
            {data.leaderboard.map((i, idx) => (
              <div key={`lb-${idx}-${i.rank}-${i.name}-${i.kind ?? 'x'}`}>
                <div
                  onClick={() => toggleLbExpand(idx, i)}
                  className={`relative flex items-center justify-between gap-3 rounded-xl border p-4 transition-colors cursor-pointer ${
                    i.isYou ? 'border-arena-primary bg-arena-primaryLight/40' : 'border-arena-border hover:bg-arena-hoverBg'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`grid h-8 w-8 place-items-center rounded-lg text-sm font-bold text-white ${
                        i.rank === 1 ? 'bg-violet-600' : i.rank === 2 ? 'bg-amber-500' : i.rank === 3 ? 'bg-slate-400' : 'bg-slate-600'
                      }`}>
                        #{i.rank}
                      </span>
                      <span className="text-base font-semibold text-arena-text">{i.name}</span>
                      {i.kind === 'ai' && (
                        <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-violet-800">AI</span>
                      )}
                      {i.kind === 'bot' && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">Sim</span>
                      )}
                      {i.kind === 'model' && (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-sky-700">Model</span>
                      )}
                    </div>
                    <p className="mt-1 pl-10 text-sm text-arena-textMuted">{i.badge}</p>
                  </div>
                  <div className="text-right flex flex-col items-end gap-1">
                    <div className="flex items-center gap-2">
                      <p className={`text-lg font-bold ${i.returnPct >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>
                        {i.returnPct >= 0 ? '+' : ''}
                        {i.returnPct}%
                      </p>
                      {i.returnPct > 0 ? <ArrowUp className="h-4 w-4 text-arena-success" /> : i.returnPct < 0 ? <ArrowDown className="h-4 w-4 text-arena-danger" /> : null}
                      <div className="ml-2 p-1 rounded-md text-arena-textMuted">
                        {expandedLbIndex === idx ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </div>
                    </div>
                    <p className={`text-xs font-semibold ${(i.profitAmount ?? 0) >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>
                      {(i.profitAmount ?? 0) >= 0 ? '+' : ''}{cur.format(i.profitAmount ?? 0)}
                    </p>
                    <p className="text-xs text-arena-textMuted">D: {i.disciplineScore} · PV: {cur.format(i.portfolioValue ?? 0)}</p>
                    <p className="text-xs text-arena-textMuted">{i.periodTradeCount ?? 0} islem · Donem K/Z: {cur.format(i.periodPnl ?? 0)}</p>
                  </div>
                </div>

                {expandedLbIndex === idx && (
                  <div className="mt-2 rounded-b-xl border border-arena-border bg-white/3 p-4 text-sm cursor-default" onClick={e => e.stopPropagation()}>
                    {lbFetching[idx] ? (
                      <div className="flex justify-center p-4"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-arena-primary"></div></div>
                    ) : (
                      <div className="space-y-4">
                        {/* Stats Header */}
                        {i.stats && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
                            <div className="bg-arena-hoverBg p-3 rounded-lg border border-arena-border/50 text-center">
                              <p className="text-xs text-arena-textMuted mb-1">Toplam İşlem</p>
                              <p className="font-semibold text-arena-text">{i.stats.total_trades}</p>
                            </div>
                            <div className="bg-arena-hoverBg p-3 rounded-lg border border-arena-border/50 text-center">
                              <p className="text-xs text-arena-textMuted mb-1">Favori Varlık</p>
                              <p className="font-semibold text-arena-text">{i.stats.favorite_symbol}</p>
                            </div>
                            <div className="bg-arena-hoverBg p-3 rounded-lg border border-arena-border/50 text-center">
                              <p className="text-xs text-arena-textMuted mb-1">Alış / Satış</p>
                              <p className="font-semibold text-arena-text">
                                <span className="text-arena-success">{i.stats.buy_count}</span>
                                <span className="text-arena-textMuted mx-1">/</span>
                                <span className="text-arena-danger">{i.stats.sell_count}</span>
                              </p>
                            </div>
                            <div className="bg-arena-hoverBg p-3 rounded-lg border border-arena-border/50 flex flex-col items-center justify-center">
                              <button 
                                onClick={() => alert('Detaylı yatırımcı profili yakında eklenecek!')}
                                className="arena-btn bg-white border border-arena-border text-xs px-3 py-1.5 hover:bg-arena-primaryLight hover:border-arena-primary/30 hover:text-arena-primary transition-colors w-full"
                              >
                                Profili İncele
                              </button>
                            </div>
                            <div className="bg-arena-hoverBg p-3 rounded-lg border border-arena-border/50 text-center">
                              <p className="text-xs text-arena-textMuted mb-1">Basari</p>
                              <p className="font-semibold text-arena-text">%{i.stats.win_rate ?? 0}</p>
                            </div>
                            <div className="bg-arena-hoverBg p-3 rounded-lg border border-arena-border/50 text-center">
                              <p className="text-xs text-arena-textMuted mb-1">Realize K/Z</p>
                              <p className={`font-semibold ${(i.stats.total_realized_pnl ?? 0) >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>{cur.format(i.stats.total_realized_pnl ?? 0)}</p>
                            </div>
                            <div className="bg-arena-hoverBg p-3 rounded-lg border border-arena-border/50 text-center">
                              <p className="text-xs text-arena-textMuted mb-1">Kazanan</p>
                              <p className="truncate text-xs font-semibold text-arena-text">{i.stats.best_trade ?? '-'}</p>
                            </div>
                            <div className="bg-arena-hoverBg p-3 rounded-lg border border-arena-border/50 text-center">
                              <p className="text-xs text-arena-textMuted mb-1">Riskli</p>
                              <p className="truncate text-xs font-semibold text-arena-text">{i.stats.worst_trade ?? '-'}</p>
                            </div>
                          </div>
                        )}

                        {(() => {
                          const rowAllocation = (i.holdings ?? []).map((h: any) => {
                            const value = h.value ?? (holdingPx(h) * h.quantity);
                            return {
                              name: h.symbol,
                              value: h.weight_pct ?? (value > 0 && i.portfolioValue ? (value / i.portfolioValue) * 100 : 0),
                              amount: value,
                            };
                          }).filter((item: any) => item.value > 0);
                          return (
                            <div className="rounded-xl border border-arena-border bg-white p-4">
                              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                  <p className="text-sm font-bold text-arena-text">Secili portfoy dagilimi</p>
                                  <p className="text-xs text-arena-textMuted">{i.name} icin agirlik, tutar ve konsantrasyon gorunumu</p>
                                </div>
                                <Target className="h-5 w-5 text-arena-primary" />
                              </div>
                              {rowAllocation.length ? (
                                <div className="grid gap-4 lg:grid-cols-[260px_1fr] lg:items-center">
                                  <div className="h-56">
                                    <ResponsiveContainer width="100%" height="100%">
                                      <PieChart>
                                        <Pie data={rowAllocation} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={2}>
                                          {rowAllocation.map((_, aidx) => <Cell key={`lb-detail-pie-${aidx}`} fill={pieColors[aidx % pieColors.length]} />)}
                                        </Pie>
                                        <Tooltip contentStyle={ttStyle} formatter={(value: any) => `${Number(value).toFixed(1)}%`} />
                                      </PieChart>
                                    </ResponsiveContainer>
                                  </div>
                                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                                    {rowAllocation.slice(0, 6).map((item: any, aidx: number) => (
                                      <div key={`${i.name}-${item.name}`} className="rounded-lg border border-arena-border bg-arena-hoverBg p-3">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="flex min-w-0 items-center gap-2 text-xs font-bold text-arena-text">
                                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: pieColors[aidx % pieColors.length] }} />
                                            <span className="truncate">{item.name}</span>
                                          </span>
                                          <span className="text-xs font-bold text-arena-primary">{item.value.toFixed(1)}%</span>
                                        </div>
                                        <p className="mt-1 text-xs text-arena-textMuted">{cur.format(item.amount)}</p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ) : (
                                <div className="grid min-h-[120px] place-items-center rounded-lg border border-dashed border-arena-border text-xs text-arena-textMuted">
                                  Bu portfoy icin acik pozisyon dagilimi henuz yok.
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                          {/* Left Column: Holdings */}
                          <div className="leaderboard-holdings-card xl:col-span-2 rounded-xl border border-arena-border bg-white p-4">
                            <p className="text-xs font-semibold text-arena-text mb-3 flex items-center gap-1">{(data.profile || '').charAt(0).toUpperCase()} Açık Pozisyonlar</p>
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-bold text-arena-text">Acik Pozisyonlar</p>
                                <p className="text-xs text-arena-textMuted">Agirlik, maliyet, anlik deger ve getiriyi genis tabloda incele</p>
                              </div>
                              <span className="rounded-full border border-arena-border bg-arena-hoverBg px-2.5 py-1 text-xs font-semibold text-arena-textSecondary">
                                {i.holdings?.length ?? 0} pozisyon
                              </span>
                            </div>
                            {i.holdings && i.holdings.length > 0 ? (
                              <div className="overflow-x-auto max-h-[360px] overflow-y-auto custom-scrollbar rounded-lg border border-arena-border">
                                <table className="min-w-[860px] w-full text-xs text-left">
                                  <thead className="sticky top-0 bg-arena-bg border-b border-arena-border/50 text-arena-textMuted z-10">
                                    <tr>
                                      <th className="pb-2 font-medium">Sembol</th>
                                      <th className="pb-2 text-right font-medium">Ağırlık</th>
                                      <th className="pb-2 text-right font-medium">Adet</th>
                                      <th className="pb-2 text-right font-medium">Maliyet</th>
                                      <th className="pb-2 text-right font-medium">Değer</th>
                                      <th className="pb-2 text-right font-medium">Kâr (₺)</th>
                                      <th className="pb-2 text-right font-medium">Getiri</th>
                                      <th className="pb-2 text-right font-medium">Giriş</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-arena-border/30">
                                    {i.holdings.map((h: any) => {
                                      const value = h.value ?? (holdingPx(h) * h.quantity);
                                      const avg = holdingAvg(h);
                                      const pnl = h.pnl ?? (value - avg * h.quantity);
                                      const pnlPct = h.pnl_pct ?? (avg * h.quantity > 0 ? (pnl / (avg * h.quantity)) * 100 : 0);
                                      const weight = h.weight_pct ?? (value > 0 && i.portfolioValue ? (value / i.portfolioValue) * 100 : 0);
                                      const entryTime = h.entry_time ?? '';
                                      return (
                                        <tr key={h.symbol} className="hover:bg-white/5 transition-colors">
                                          <td className="py-2 font-medium whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                              <span>{h.symbol}</span>
                                              <div className="flex gap-1">
                                                <button onClick={() => quickOpenForTrade(h.symbol, h.quantity, 'BUY')} className="px-1.5 py-0.5 text-xs rounded bg-green-50 text-green-700 hover:bg-green-100" title="Al">
                                                  AL
                                                </button>
                                                <button onClick={() => quickOpenForTrade(h.symbol, h.quantity, 'SELL')} disabled={!h.quantity || h.quantity <= 0} className="px-1.5 py-0.5 text-xs rounded bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed" title="Sat">
                                                  SAT
                                                </button>
                                              </div>
                                            </div>
                                          </td>
                                          <td className="py-2 text-right text-arena-textMuted">{weight.toFixed(1)}%</td>
                                          <td className="py-2 text-right">{h.quantity}</td>
                                          <td className="py-2 text-right text-arena-textMuted">{cur2.format(avg)}</td>
                                          <td className="py-2 text-right font-medium">{cur2.format(value)}</td>
                                          <td className={`py-2 text-right font-medium ${pnl >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>
                                            {pnl >= 0 ? '+' : ''}{cur2.format(pnl)}
                                          </td>
                                          <td className={`py-2 text-right ${pnl >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>
                                            {pnl >= 0 ? '+' : ''}{pnlPct.toFixed(1)}%
                                          </td>
                                          <td className="py-2 text-right text-[10px] text-arena-textMuted whitespace-nowrap">{entryTime}</td>
                                        </tr>
                                      )
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <div className="text-xs text-arena-textMuted p-4 text-center border border-dashed border-arena-border/50 rounded-lg">Açık pozisyon bulunmuyor.</div>
                            )}
                          </div>

                          {/* Right Column: Trades Timeline */}
                          <div>
                            <p className="text-xs font-semibold text-arena-text mb-3 flex items-center gap-1">⏱️ Son İşlemler</p>
                            {i.trades && i.trades.length > 0 ? (
                              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                                {i.trades.map((t: any, tidx: number) => (
                                  <div key={tidx} className="flex items-center justify-between p-2 rounded border border-arena-border/30 bg-arena-hoverBg">
                                    <div className="flex items-center gap-3">
                                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${t.side === 'BUY' ? 'bg-arena-success/20 text-arena-success' : 'bg-arena-danger/20 text-arena-danger'}`}>
                                        {t.side === 'BUY' ? 'AL' : 'SAT'}
                                      </div>
                                      <div>
                                        <p className="text-sm font-semibold text-arena-text">{t.symbol}</p>
                                        <p className="text-[10px] text-arena-textMuted">{t.timestamp}</p>
                                      </div>
                                    </div>
                                    <div className="text-right">
                                      <p className="text-xs font-medium">{t.quantity} adet</p>
                                      <p className="text-[10px] text-arena-textMuted">₺{t.price}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="text-xs text-arena-textMuted p-4 text-center border border-dashed border-arena-border/50 rounded-lg">Henüz işlem geçmişi yok.</div>
                            )}
                          </div>
                          <div className="rounded-xl border border-arena-border bg-white p-4">
                            <p className="text-xs font-semibold text-arena-text mb-3 flex items-center gap-1">Kapali Pozisyonlar</p>
                            {i.closedPositions && i.closedPositions.length > 0 ? (
                              <div className="overflow-x-auto max-h-[300px] overflow-y-auto custom-scrollbar">
                                <table className="w-full text-xs text-left">
                                  <thead className="sticky top-0 bg-arena-bg border-b border-arena-border/50 text-arena-textMuted z-10">
                                    <tr>
                                      <th className="px-3 py-2 font-medium">Sembol</th>
                                      <th className="pb-2 text-right font-medium">Adet</th>
                                      <th className="pb-2 text-right font-medium">Alis</th>
                                      <th className="pb-2 text-right font-medium">Satis</th>
                                      <th className="pb-2 text-right font-medium">K/Z</th>
                                      <th className="pb-2 text-right font-medium">Getiri</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-arena-border/30">
                                    {i.closedPositions.map((p: any, pidx: number) => (
                                      <tr key={`${p.symbol}-${pidx}`} className="hover:bg-white/5 transition-colors">
                                        <td className="py-2 font-medium whitespace-nowrap">{p.symbol}</td>
                                        <td className="py-2 text-right">{p.quantity}</td>
                                        <td className="py-2 text-right text-arena-textMuted">{cur2.format(p.buyPrice ?? 0)}</td>
                                        <td className="py-2 text-right text-arena-textMuted">{cur2.format(p.sellPrice ?? 0)}</td>
                                        <td className={`py-2 text-right font-semibold ${(p.realizedPnl ?? 0) >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>{(p.realizedPnl ?? 0) >= 0 ? '+' : ''}{cur2.format(p.realizedPnl ?? 0)}</td>
                                        <td className={`py-2 text-right ${(p.returnPct ?? 0) >= 0 ? 'text-arena-success' : 'text-arena-danger'}`}>{(p.returnPct ?? 0) >= 0 ? '+' : ''}{(p.returnPct ?? 0).toFixed(1)}%</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <div className="text-xs text-arena-textMuted p-4 text-center border border-dashed border-arena-border/50 rounded-lg">Kapali pozisyon bulunmuyor.</div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-arena-textMuted leading-relaxed">
            Sıralama eğitim ve motivasyon içindir; çoklu tarayıcı oturumları sunucuda ayrı sanal portföy olarak tutulur. Yatırım tavsiyesi değildir.
          </p>
        </Panel>
      </div>
    );
    }

    if (page === 'coach') return (
      <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
        <div className="flex flex-col gap-4 rounded-3xl border border-white/70 bg-gradient-to-br from-white via-slate-50 to-blue-50 p-4 shadow-[0_18px_60px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between lg:p-6">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-600/10 px-3 py-1 text-xs font-semibold text-blue-700">
              <Sparkles className="h-3.5 w-3.5" />
              Akıllı koç modu
            </div>
            <h2 className="text-2xl font-bold text-arena-text">AI Koç Analizi</h2>
            <p className="max-w-3xl text-sm text-arena-textSecondary">
              Varsayılan rapor kural tabanlı çalışır. AI analizi manuel olarak açıldığında daha derin yorum üretir.
            </p>
          </div>
          <button
            type="button"
            onClick={runManualCoachAnalysis}
            disabled={manualCoachBusy}
            className="group inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-blue-600 via-cyan-600 to-emerald-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-blue-500/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/20">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="text-left leading-tight">
              <span className="block">{manualCoachBusy ? 'Analiz sürüyor...' : 'AI Analiz Et'}</span>
              <span className="block text-[11px] font-normal text-white/80">Hızlı ve detaylı yorum üret</span>
            </span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
        {msg && page === 'coach' && (
          <p className={`text-sm font-medium ${msg.includes('çalıştırılamadı') ? 'text-rose-600' : 'text-emerald-700'}`}>{msg}</p>
        )}
        <section className="grid gap-6 lg:grid-cols-2">
          <Panel title="Performans Metrikleri" subtitle="Davranış puanları" icon={<Activity className="h-5 w-5" />}>
            <div className="h-[220px]">
              <ResponsiveContainer>
                <LineChart data={data.performanceSeries}>
                  <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} domain={[0,100]} />
                  <Tooltip contentStyle={ttStyle} />
                  <Legend />
                  <Line type="monotone" dataKey="value" stroke="#d97706" strokeWidth={2.5} dot={{r:4,fill:'#d97706'}} name="Puan" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Yatırımcı Profili" subtitle="AI davranış analizi" icon={<Brain className="h-5 w-5" />}>
            <div className={`rounded-xl p-[2px] bg-gradient-to-br from-arena-primary to-arena-secondary`}>
              <div className="rounded-[10px] bg-white p-4 h-full">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">Profil</p>
                    <h3 className="mt-1 font-display text-xl font-bold text-arena-text">{data.profile}</h3>
                  </div>
                  <div className={`grid h-12 w-12 place-items-center rounded-xl ${profileColors[data.profile]} text-white text-lg`}>{(data.profile || '').charAt(0).toUpperCase()}</div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <ProfileMetric label="Risk İştahı" value={enhancedRisk} />
                  <ProfileMetric label="İşlem Disiplini" value={data.coach.disciplineScore} />
                  <ProfileMetric label="Bekleme Sabrı" value={Math.max(100-data.trades.length*5,40)} />
                  <ProfileMetric label="Portföy Dengesi" value={data.coach.diversificationScore} />
                </div>
                <div className="mt-4 rounded-xl border border-arena-border bg-arena-hoverBg p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">Skor Okuması</p>
                  <div className="mt-2 space-y-2 text-sm leading-relaxed text-arena-textSecondary">
                    <p><span className="font-semibold text-arena-text">Disiplin:</span> {coachNarrative.disciplineText}</p>
                    <p><span className="font-semibold text-arena-text">Sabır:</span> {coachNarrative.patienceText}</p>
                    <p><span className="font-semibold text-arena-text">Denge:</span> {coachNarrative.balanceText}</p>
                  </div>
                </div>
              </div>
            </div>
          </Panel>
        </section>
        <Panel title="Kural Tabanlı Davranış Analizleri" subtitle="Anında çalışan yerel koç kuralları" icon={<Sparkles className="h-5 w-5" />}>
          <div className="grid gap-3 md:grid-cols-2">
            {data.insights.map(i=><InsightCard key={i.title} insight={i} />)}
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border border-arena-border bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">Kural özeti</p>
              <p className="mt-2 text-sm leading-relaxed text-arena-textSecondary">{data.coach.summary}</p>
              <div className="mt-3 rounded-lg bg-arena-hoverBg px-3 py-2 text-xs leading-relaxed text-arena-textSecondary">
                Risk, disiplin, sabır ve denge puanları; işlem sıklığı, portföy yoğunluğu, nakit tamponu ve davranış tekrarları birlikte okunarak üretilir.
              </div>
              <ul className="mt-3 space-y-1 text-sm text-arena-textSecondary">
                {data.coach.warnings.map((warning) => <li key={warning}>• {warning}</li>)}
              </ul>
            </div>
            <div className="rounded-xl border border-arena-border bg-arena-hoverBg p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">Koç değerlendirme özeti</p>
                  <p className="mt-1 text-xs text-arena-textMuted">{manualCoach?.aiEnabled ? 'Gemini ile üretildi' : 'Henüz çalıştırılmadı veya kural yedeği kullanıldı'}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${manualCoach?.aiEnabled ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>
                  {manualCoach?.aiEnabled ? 'AI' : 'Manuel'}
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-arena-textSecondary">
                {manualCoach?.summary ?? 'AI analizi için butona bas. Bu işlem otomatik çalışmaz.'}
              </p>
              {manualCoach?.focus && <p className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-arena-primary">Odak: {manualCoach.focus}</p>}
              {manualCoach?.warnings?.length ? (
                <ul className="mt-3 space-y-1 text-sm text-arena-textSecondary">
                  {manualCoach.warnings.map((warning) => <li key={warning}>• {warning}</li>)}
                </ul>
              ) : null}
            </div>
          </div>
          <div className="mt-4 rounded-xl border border-arena-primary/10 bg-arena-primaryLight p-4 text-sm text-arena-primary">
            Not: {data.disclaimer}
          </div>
        </Panel>
      </div>
    );

    if (page === 'aiInvestor') {
      const ap = aiPortfolio;
      const fb = data.aiCoach;
      const pv = ap?.portfolioValue ?? fb.portfolioValue;
      const cashV = ap?.cash ?? fb.cash ?? 100000;
      const pnlV = ap?.pnl ?? fb.pnl;
      const retV = ap?.returnPct ?? fb.returnPct;
      const analysis = ap?.lastAnalysis ?? fb.lastAnalysis;
      const source = ap?.lastPlanSource ?? fb.lastPlanSource;
      const gem = ap?.integrations?.gemini ?? data.integrations.gemini;
      const holdings = ap?.holdings ?? [];
      const trades = ap?.trades ?? [];
      const stepInfo = ap?.step;

      return (
        <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-arena-text flex items-center gap-2">
                <Bot className="h-7 w-7 text-arena-primary" aria-hidden />
                AI Yatırımcı
              </h2>
              <p className="mt-2 text-sm text-arena-textSecondary max-w-2xl leading-relaxed">
                Kullanıcı portföyünden bağımsız sanal bakiye ile çalışır. Sadece manuel olarak çalışır; "Bir adım çalıştır" butonunu kullanın.
                {ap?.disclaimer ? ` ${ap.disclaimer}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={runAiStep} disabled={aiBusy} className="arena-btn arena-btn-primary whitespace-nowrap">
                {aiBusy ? 'Çalışıyor...' : 'Bir adım çalıştır'}
              </button>
              <span className="self-center rounded-full px-3 py-1 text-xs font-semibold bg-slate-100 text-slate-600">
                Kural tabanlı mod
              </span>
            </div>
          </div>

          {msg && (
            <p className={`text-sm font-medium ${msg.includes('başarısız') || msg.includes('çalıştırılamadı') ? 'text-rose-600' : 'text-emerald-700'}`}>{msg}</p>
          )}

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard title="AI portföy değeri" value={cur.format(pv)} subtitle={`Nakit: ${cur.format(cashV)}`} accent="bg-violet-600" icon={<Wallet className="h-5 w-5" />} />
            <MetricCard title="AI kar/zarar" value={`${pnlV>=0?'+':''}${cur.format(pnlV)}`} subtitle="100.000₺ başlangıça göre" accent="bg-arena-success" icon={<TrendingUp className="h-5 w-5" />} />
            <MetricCard title="Getiri %" value={`${retV>=0?'+':''}${retV.toFixed(2)}%`} subtitle="Simülasyon performansı" accent="bg-arena-amber" icon={<Coins className="h-5 w-5" />} />
            <MetricCard title="Son plan kaynağı" value={source === 'gemini' ? 'Gemini' : source === 'rules' ? 'Kurallar' : '—'} subtitle="Analiz motoru" accent="bg-arena-secondary" icon={<Sparkles className="h-5 w-5" />} />
          </section>

          {stepInfo && (
            <Panel title="Son adım özeti" subtitle={`Planlanan: ${stepInfo.plannedActions}`} icon={<Activity className="h-5 w-5" />}>
              <div className="grid gap-4 md:grid-cols-2 text-sm">
                <div>
                  <p className="font-semibold text-arena-text mb-2">Gerçekleşen</p>
                  <ul className="space-y-1 text-arena-textSecondary">
                    {stepInfo.executed.length ? stepInfo.executed.map((t) => (
                      <li key={t.id}>{t.side} {t.quantity} {t.symbol} @ {cur2.format(t.price)}</li>
                    )) : <li>İşlem yok</li>}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-arena-text mb-2">Atlanan</p>
                  <ul className="space-y-1 text-arena-textSecondary">
                    {stepInfo.skipped.length ? stepInfo.skipped.map((s, idx) => (
                      <li key={`${s.symbol}-${idx}`}>{s.symbol} {s.reason ?? ''}</li>
                    )) : <li>—</li>}
                  </ul>
                </div>
              </div>
            </Panel>
          )}

          <Panel title="AI analizi" subtitle="Kural tabanlı değerlendirme" icon={<Brain className="h-5 w-5" />}>
            <p className="text-sm text-arena-textSecondary leading-relaxed whitespace-pre-wrap">{analysis || 'Analiz için bir adım çalıştırın.'}</p>
          </Panel>

          <section className="grid gap-6 xl:grid-cols-2">
            <Panel title="AI pozisyonları" subtitle="Sanal hisse dağılımı" icon={<Target className="h-5 w-5" />}>
              {holdings.length ? (
                <div className="space-y-2">
                  {holdings.map((h) => (
                    <div key={h.symbol} className="flex items-center justify-between rounded-xl border border-arena-border px-3 py-2 text-sm">
                      <span className="font-semibold text-arena-text">{h.symbol}</span>
                      <span className="text-arena-textMuted">{h.quantity} lot</span>
                      <span className="text-arena-textSecondary">{cur.format(h.value)}</span>
                      <span className={h.pnl>=0?'text-arena-success':'text-arena-danger'}>{h.pnl>=0?'+':''}{cur.format(h.pnl)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-arena-textMuted">Henüz pozisyon yok. Bir adım çalıştırarak alım simülasyonu başlatın.</p>
              )}
            </Panel>
            <Panel title="AI işlem geçmişi" subtitle="Son kayıtlar" icon={<Flame className="h-5 w-5" />}>
              {trades.length ? (
                <div className="space-y-2">
                  {trades.map((t) => (
                    <div key={t.id} className="rounded-xl border border-arena-border p-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-arena-text">{t.symbol}</span>
                        <span className={`arena-badge ${t.side==='BUY'?'bg-arena-successBg text-arena-success border border-arena-success/20':'bg-arena-dangerBg text-arena-danger border border-arena-danger/20'}`}>{t.side==='BUY'?'AL':'SAT'}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap justify-between gap-2 text-xs text-arena-textMuted">
                        <span>{num.format(t.quantity)} @ {cur2.format(t.price)}</span>
                        <span>{t.timestamp}</span>
                      </div>
                      <p className="mt-1 text-xs text-arena-textSecondary">{t.emotion_tag}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-arena-textMuted">İşlem kaydı yok.</p>
              )}
            </Panel>
          </section>
        </div>
      );
    }

    // Default Dashboard (Genel Bakış)
    return (
      <div className="p-4 lg:p-8 max-w-screen-xl mx-auto space-y-6 animate-fade-in">
        {/* Header */}
        <header className="arena-card p-6 lg:p-8">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-arena-primaryLight px-3 py-1.5 text-xs font-semibold text-arena-primary">
                <Sparkles className="h-3.5 w-3.5" /> Portfy
              </div>
              <h1 className="mt-4 font-display text-3xl font-bold text-arena-text lg:text-4xl">
                AI destekli sanal trading ve davranışsal finans koçu
              </h1>
              
              {data.sessionId === 'demo-local' && (
                <div className="mt-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-800">
                  <ServerOff className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-sm">Sunucu Bağlantısı Kurulamadı (Demo Mod)</h3>
                    <p className="mt-1 text-xs leading-relaxed opacity-90">
                      Backend (FastAPI) sunucusuna ulaşılamadığı için sınırlı (5 hisselik) test verileri gösteriliyor.
                      Tüm sembolleri ve güncel verileri görmek için bilgisayarınızda <code className="bg-white/50 px-1 py-0.5 rounded">uvicorn backend.app.main:app --reload</code> komutu ile sunucuyu başlatıp sayfayı yenileyin.
                    </p>
                  </div>
                </div>
              )}

              {data.marketMeta && (
                <p className="mt-2 text-xs text-arena-textMuted">
                  Piyasa evreni: {data.marketMeta.symbolCount ?? data.market.length} sembol · Canlı kotasyon:{' '}
                  {data.marketMeta.liveQuotes ?? '—'} · Mod: {data.marketMeta.mode} · {marketUpdateLabel}
                </p>
              )}
              {hasLiveMarketWarning && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  Canlı piyasa verileri gelmiyorsa bilgiler güncel olmayabilir. {marketUpdateLabel}. Piyasayı Güncelle ile yeniden deneyin.
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={onRefresh} disabled={ref} className="arena-btn arena-btn-primary text-xs">
                  {ref ? 'Güncelleniyor...' : 'Piyasayı Güncelle'}
                </button>
                {msg && <p className="self-center text-sm text-arena-textSecondary font-medium text-rose-500">{msg}</p>}
              </div>
              <p className="mt-3 text-sm text-arena-textSecondary leading-relaxed">
                Bu platform yatırım tavsiyesi vermez. Amaç, davranışlarınızı analiz etmek ve yatırım disiplini geliştirmektir.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <StatusPill icon={<ShieldCheck className="h-3.5 w-3.5" />} label="Sanal portföy başlangıcı" />
                <StatusPill icon={<Brain className="h-3.5 w-3.5" />} label={`Profil: ${data.profile}`} />
                <StatusPill icon={<Activity className="h-3.5 w-3.5" />} label={loading?'Yükleniyor':'Sistem Aktif'} />
              </div>
            </div>
            <div className="grid gap-3 sm:min-w-[260px]">
              <div className="arena-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">Risk Skoru</p>
                <div className="mt-3 flex items-end justify-between gap-4">
                  <div>
                    <p className="font-display text-3xl font-bold text-arena-text">{data.coach.riskScore}</p>
                    <p className="text-sm text-arena-textSecondary">{scoreBandLabel(data.coach.riskScore)} davranışsal risk</p>
                  </div>
                  <RiskRing value={data.coach.riskScore} />
                </div>
                <div className="mt-4 rounded-xl border border-arena-border bg-arena-hoverBg p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">Neden bu puan?</p>
                  <p className="mt-2 text-sm leading-relaxed text-arena-textSecondary">{coachNarrative.riskText}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-white px-3 py-2 text-xs text-arena-textSecondary">
                      İşlem sayısı: <span className="font-semibold text-arena-text">{coachNarrative.tradeCount}</span>
                    </div>
                    <div className="rounded-lg bg-white px-3 py-2 text-xs text-arena-textSecondary">
                      En büyük pozisyon: <span className="font-semibold text-arena-text">%{coachNarrative.topWeight.toFixed(0)}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="arena-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">Günlük Koç Notu</p>
                <p className="mt-2 text-sm text-arena-textSecondary leading-relaxed">{data.coach.summary}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Metrics */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 stagger">
          <MetricCard title="Portföy Değeri" value={cur.format(data.portfolioValue)} subtitle={`Nakit: ${cur.format(data.cash)}`} accent="bg-arena-primary" icon={<Wallet className="h-5 w-5" />} />
          <MetricCard title="Kar/Zarar" value={`${data.pnl>=0?'+':''}${cur.format(data.pnl)}`} subtitle={`${pChange>=0?'Pozitif':'Negatif'} getiri`} accent="bg-arena-success" icon={<TrendingUp className="h-5 w-5" />} />
          <MetricCard title="Disiplin Skoru" value={String(data.coach.disciplineScore)} subtitle="Duygusal kontrol ve planlılık" accent="bg-arena-amber" icon={<BadgeCheck className="h-5 w-5" />} />
          <MetricCard title="Çeşitlendirme" value={String(data.coach.diversificationScore)} subtitle="Sektör dağılımı dengesi" accent="bg-arena-secondary" icon={<ChartColumnBig className="h-5 w-5" />} />
        </section>

        {/* Piyasa Özeti (Kur, Altın) */}
        <RatesPanel rates={data.rates} rateChanges24h={data.rateChanges24h} marketSummary={data.marketSummary} market={data.market} />

        {/* Market + Portfolio Mix */}
        <section className="grid gap-6 xl:grid-cols-12">
          <Panel className="xl:col-span-8" title="Öne çıkanlar" subtitle="BIST — likidite ve sektör çeşitliliği" icon={<Users className="h-5 w-5" />}>
            <div className={`grid gap-3 sm:grid-cols-2 ${sidebarOpen ? 'lg:grid-cols-2' : 'lg:grid-cols-3'}`}>
              {featuredMarket.map((s) => (
                renderMarketCard(s)
              ))}
            </div>
            {/* expanded card is rendered below the section for full-width layout */}
          </Panel>
          <Panel className="xl:col-span-4" title="Son İşlemler" subtitle="Geçmiş" icon={<Flame className="h-5 w-5" />}>
            <div className="space-y-2">
              {data.trades.slice(0,4).map(t=>(
                <div key={t.id} className="rounded-xl border border-arena-border p-3 hover:bg-arena-hoverBg transition-colors">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold text-arena-text">{t.symbol}</span>
                    <span className={`arena-badge ${t.side==='BUY'?'bg-arena-successBg text-arena-success border border-arena-success/20':'bg-arena-dangerBg text-arena-danger border border-arena-danger/20'}`}>{t.side==='BUY'?'AL':'SAT'}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-arena-textMuted">
                    <span>{num.format(t.quantity)} lot</span>
                    <span>{cur2.format(t.price)}</span>
                    <span>{t.timestamp}</span>
                  </div>
                  {(t.emotionTag ?? t.emotion_tag) && (
                    <p className="mt-1 text-xs text-arena-textSecondary">{t.emotionTag ?? t.emotion_tag}</p>
                  )}
                </div>
              ))}
            </div>
          </Panel>
        </section>
        
        {/* If stocks are expanded, show them full-width below the panels to avoid cramped layout */}
        {expandedSymbols.size > 0 && (() => {
          const expandedStocks = Array.from(expandedSymbols)
            .map(sym => mmap[sym])
            .filter(s => s);
          
          if (expandedStocks.length === 0) return null;
          return (
            <section className="mt-6 p-4 lg:p-8 max-w-screen-xl mx-auto">
              <div className="grid gap-4 lg:grid-cols-2">
                {expandedStocks.map(f => (
                  <MarketCard key={f.symbol} stock={f} expanded={true} onToggle={() => openStock(f)}>
                    <OrderPanel stock={f} />
                  </MarketCard>
                ))}
              </div>
            </section>
          );
        })()}

        <section>
          <NewsFeed />
        </section>

        <footer className="arena-card px-6 py-4 text-xs text-arena-textMuted">
          Portfy — eğitim ve davranış odaklı sanal borsa simülasyonu. Yatırım tavsiyesi veya aracılık hizmeti sunulmaz.
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-arena-bg relative">
      {showAuthModal && !loading && <LoginScreen onSuccess={handleAuthSuccess} />}
      
      {/* Toast Message */}
      {msg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 bg-arena-hoverBg border border-arena-border px-4 py-2 rounded-lg text-sm text-arena-text shadow-lg z-50 flex items-center gap-2">
          {msg}
        </div>
      )}
      
      {/* AI Coach Floating Chat */}
      <AiCoachChat currentPage={page} onNavigate={navTo} />

      <Sidebar
        activePage={page}
        onNavigate={navTo}
        mobileOpen={mob}
        onMobileToggle={() => setMob(!mob)}
        desktopOpen={sidebarOpen}
        onDesktopToggle={() => setSidebarOpen((v) => !v)}
        user={user}
        data={data}
        onLogout={handleLogout}
        theme={theme}
        onThemeToggle={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
      />
      <div className={`transition-[margin-left] duration-300 ${sidebarOpen ? 'lg:ml-[260px]' : 'lg:ml-0'}`}>
        <MarketTicker market={data.market.slice(0, 140)} />
        {renderPageContent()}
      </div>
    </div>
  );
}

function buildPie(h:Holding[]) {
  const t=h.reduce((s,i)=>s+i.quantity*holdingPx(i),0);
  if(!t) return [{name:'Nakit',value:100}];
  return h.map(i=>({name:i.symbol,value:((i.quantity*holdingPx(i))/t)*100}));
}

function localTrade(cur:DashboardData,form:{symbol:string;side:'BUY'|'SELL';quantity:number;leverage?:number},mm:Record<string,StockItem>) {
  const p=mm[form.symbol]?.price??0;
  if(!p) return cur;
  const hm=new Map(cur.holdings.map(i=>[i.symbol,{...i}]));
  const ex=hm.get(form.symbol);
  const tv=form.quantity*p;
  if(form.side==='BUY'){
    if(cur.cash<tv) return cur;
    const tq=(ex?.quantity??0)+form.quantity;
    const ba=((ex?.quantity??0)*(ex?.averageCost??p)+form.quantity*p)/tq;
    hm.set(form.symbol,{symbol:form.symbol,quantity:tq,averageCost:ba,currentPrice:p});
  } else {
    if(!ex||ex.quantity<form.quantity) return cur;
    const r=ex.quantity-form.quantity;
    if(r<=0) hm.delete(form.symbol); else hm.set(form.symbol,{...ex,quantity:r});
  }
  const holdings=Array.from(hm.values()).map(i=>({...i,currentPrice:mm[i.symbol]?.price??i.currentPrice}));
  const cash=form.side==='BUY'?cur.cash-tv:cur.cash+tv;
  const pv=cash+holdings.reduce((s,i)=>s+i.quantity*i.currentPrice,0);
  const initialC = cur.portfolioValue - cur.pnl;
  const pnl=pv-initialC;
  const trades=[{id:Date.now(),symbol:form.symbol,side:form.side,quantity:form.quantity,price:p,timestamp:new Date().toLocaleString('tr-TR',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'}),emotionTag:form.side==='SELL'&&form.quantity>100?'Panik riski':form.side==='BUY'?'Momentum sinyali':'Planlı karar'},...cur.trades];
  const tpv=holdings.reduce((s,i)=>s+i.quantity*i.currentPrice,0)||1;
  const conc=holdings.length?Math.max(...holdings.map(i=>(i.quantity*i.currentPrice)/tpv)):0;
  const bc=trades.filter(i=>i.side==='BUY').length;
  const sc=trades.filter(i=>i.side==='SELL').length;
  const rs=Math.min(95,38+bc*4+sc*3+Math.round(conc*20));
  const ds=Math.max(35,90-trades.length*2+(holdings.length>=3?6:0));
  const dvs=Math.max(30,100-Math.round(conc*55)-Math.max(0,4-holdings.length)*5);
  const profile:ProfileName=ds>=84&&conc<0.35?'Long-Term Investor':rs>=80?'Risk Seeker':sc>bc&&ds<70?'Emotional Trader':bc>sc&&rs>=60?'Momentum Trader':'Conservative Investor';
  const w:string[]=[];
  if(trades[0]?.side==='SELL') w.push('Stres altında satış eğilimi');
  if(conc>0.45) w.push('Tek sektör yoğunluğu fazla');
  if(trades.length>=5) w.push('Aşırı işlem davranışı');
  if(holdings.length<3) w.push('Çeşitlilik düşük');
  if(!w.length) w.push('Davranış dengeli');
  return {...cur,holdings,cash,portfolioValue:pv,pnl,trades,profile,coach:{riskScore:rs,disciplineScore:ds,portfolioHealth:Math.max(40,Math.round((ds+dvs)/2)),diversificationScore:dvs,summary:`Profilin ${profile.toLowerCase()} çizgisinde. Risk ${rs}, disiplin ${ds}.`,warnings:w}};
}

export default App;

