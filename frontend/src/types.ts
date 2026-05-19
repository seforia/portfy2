export type ProfileName =
  | 'Conservative Investor'
  | 'Momentum Trader'
  | 'Risk Seeker'
  | 'Long-Term Investor'
  | 'Emotional Trader';

export type StockItem = {
  symbol: string;
  name: string;
  exchange?: 'BIST' | 'NASDAQ' | string;
  asset_class?: 'equity' | 'crypto' | 'commodity' | 'fund' | 'warrant' | string;
  sector: string;
  price: number;
  changePct: number;
  dayVolume: string;
  volume_tl?: number;
  high?: number;
  low?: number;
  open?: number;
  bid?: number;
  ask?: number;
  prev_close?: number;
  updateTime?: string | null;
};

export type Holding = {
  symbol: string;
  quantity: number;
  averageCost?: number;
  average_cost?: number;
  currentPrice?: number;
  current_price?: number;
  value?: number;
  pnl?: number;
  pnl_pct?: number;
  cost_basis?: number;
  sector?: string;
  exchange?: string;
  asset_class?: string;
  day_change_pct?: number | null;
  weight_pct?: number | null;
};

export type TradeRecord = {
  id: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  timestamp: string;
  emotionTag?: string;
  emotion_tag?: string;
  reasoning?: string;
};

export type LeaderboardItem = {
  rank: number;
  name: string;
  returnPct: number;
  profitAmount?: number;
  portfolioValue?: number;
  disciplineScore: number;
  badge: string;
  kind?: 'ai' | 'bot' | 'player' | 'model';
  isYou?: boolean;
  portfolio?: string[];
  holdings?: Holding[];
  stats?: {
    total_trades: number;
    favorite_symbol: string;
    buy_count: number;
    sell_count: number;
    win_count?: number;
    loss_count?: number;
    win_rate?: number;
    total_realized_pnl?: number;
    best_trade?: string;
    worst_trade?: string;
  };
  trades?: TradeRecord[];
  closedPositions?: {
    symbol: string;
    buyPrice: number;
    sellPrice: number;
    quantity: number;
    realizedPnl: number;
    buyTime: string;
    sellTime: string;
    returnPct: number;
  }[];
  periodPnl?: number;
  periodTradeCount?: number;
};

export type InsightItem = {
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
};

export type CoachNote = {
  riskScore: number;
  disciplineScore: number;
  portfolioHealth: number;
  diversificationScore: number;
  summary: string;
  warnings: string[];
  focus?: string;
};

export type ManualCoachReport = {
  summary: string;
  warnings: string[];
  focus?: string;
  aiEnabled: boolean;
  mode?: 'ai' | 'rules';
  disclaimer?: string;
  metrics?: {
    riskScore?: number;
    disciplineScore?: number;
    diversificationScore?: number;
    patienceScore?: number;
  };
};

export type IntegrationStatus = {
  enabled: boolean;
  model?: string;
  projectId?: string | null;
};

export type NewsItem = {
  title: string;
  link: string;
  pubDate: string;
  description: string;
  source?: string;
};

export type FundRow = {
  code: string;
  name: string;
  price: number;
  marketCap?: number | null;
  investors?: number | null;
  date?: string;
};

export type AiCoachSummary = {
  portfolioValue: number;
  pnl: number;
  returnPct: number;
  cash: number;
  lastAnalysis: string;
  lastPlanSource: string;
};

export type AiCoachHoldingRow = {
  symbol: string;
  quantity: number;
  average_cost: number;
  current_price: number;
  value: number;
  pnl: number;
};

export type AiCoachTradeRow = {
  id: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  timestamp: string;
  emotion_tag: string;
  reasoning?: string;
};

export type AiCoachPortfolioResponse = {
  holdings: AiCoachHoldingRow[];
  trades: AiCoachTradeRow[];
  cash: number;
  portfolioValue: number;
  pnl: number;
  returnPct: number;
  lastAnalysis: string;
  lastPlanSource: string;
  integrations: {
    gemini: IntegrationStatus;
  };
  disclaimer: string;
  step?: {
    executed: AiCoachTradeRow[];
    skipped: { symbol: string; side?: string; quantity?: number; reason?: string }[];
    plannedActions: number;
  };
};

export type SuitabilityQuestion = {
  id: string;
  question: string;
  options: { value: string; label: string }[];
};

export type SuitabilityResult = {
  profile: string;
  profile_en: string;
  description: string;
  riskLevel: string;
  riskScore: number;
  totalScore: number;
  maxScore: number;
  sessionId?: string;
  recommendedProducts?: string[];
};

export type DashboardData = {
  market: StockItem[];
  holdings: Holding[];
  trades: TradeRecord[];
  leaderboard: LeaderboardItem[];
  insights: InsightItem[];
  coach: CoachNote;
  profile: ProfileName;
  portfolioValue: number;
  cash: number;
  pnl: number;
  portfolioSeries: { date: string; value: number }[];
  performanceSeries: { label: string; value: number }[];
  integrations: {
    gemini: IntegrationStatus;
    firebase: IntegrationStatus;
  };
  aiCoach: AiCoachSummary;
  suitability?: SuitabilityResult | null;
  disclaimer: string;
  sessionId?: string;
  displayName?: string | null;
  rates?: Record<string, number>;
  rateChanges24h?: Record<string, number | null>;
  marketSummary?: Record<string, { label?: string; price?: number | null; changePct?: number | null; period?: string }>;
  marketMeta?: {
    symbolCount?: number;
    liveQuotes?: number;
    apiSymbols?: number;
    mode?: string;
    symbolsFile?: string;
    lastUpdatedAt?: string;
    liveCoverage?: number;
    isLive?: boolean;
    staleWarning?: boolean;
    aiAutopilot?: {
      intervalSec?: number;
      lastTick?: string | null;
      lastError?: string | null;
    };
  };
};
