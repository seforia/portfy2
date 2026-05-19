import { useState, useRef, useEffect } from 'react';
import img2 from '../data/img/2.png';
import img3 from '../data/img/3.png';
import img4 from '../data/img/4.png';
import img5 from '../data/img/5.png';
import { MessageSquare, X, Send, Bot, User, Loader2, Sparkles, SkipForward, ArrowRight, Check } from 'lucide-react';
import { apiFetch } from '../api';
import { useOnboarding } from '../OnboardingContext';
import type { NavPage } from './Sidebar';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const COACH_AVATAR_IMG_CLASS = 'h-full w-full scale-[2.45] object-cover object-center';
const CHAT_ICON_BY_PAGE: Record<NavPage, string> = {
  dashboard: img2,
  news: img3,
  symbols: img4,
  portfolio: img5,
  leaderboard: img2,
  academy: img3,
  suitability: img4,
  coach: img5,
  aiInvestor: img2,
  crypto: img3,
  viop: img4,
  warrants: img5,
  commodities: img2,
  market: img3,
};

type Message = {
  role: 'user' | 'model';
  content: string;
};

interface OnboardingStep {
  icon: string;
  title: string;
  description: string;
  tip: string;
  targetPage?: NavPage;
  pageLabel?: string;
}

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    icon: '🎯',
    title: 'Platformu Kısa Anla',
    description: 'Portfy, yatırım davranışını puanlarla açıklar. Risk skoru, disiplin, sabır ve denge birlikte okunur; amaç sana neden bu puanın verildiğini net anlatmaktır.',
    tip: 'İlk önce puanların neyi anlattığını, sonra da ekranların nasıl çalıştığını öğrenebilirsin.',
  },
  {
    icon: '📈',
    title: 'Canlı Piyasaları İncele',
    description: 'Piyasalar ekranında BIST, NASDAQ, kripto, fon, varant ve emtia evrenini canlı kotasyonlarla filtreleyebilir ve sıralayabilirsin. Hangi varlığın neden öne çıktığını burada görürsün.',
    tip: 'En çok yükselenleri, en yüksek hacimlileri ve farklı varlık sınıflarını ayrı ayrı inceleyebilirsin.',
    targetPage: 'symbols',
    pageLabel: 'Piyasalar',
  },
  {
    icon: '🧾',
    title: 'Uygunluk Testini Tamamla',
    description: 'Resmi uygunluk testi ile risk profilini belirle. Bu adım, hangi ürünlerde daha rahat ilerleyebileceğini ve hangi alanlarda temkinli olman gerektiğini anlatır.',
    tip: 'Test sonucu portföy önerilerini, risk seviyeni ve ürün uyumunu daha doğru şekillendirir.',
    targetPage: 'suitability',
    pageLabel: 'Uygunluk Testi',
  },
  {
    icon: '📊',
    title: 'Portföyünü Yönet',
    description: 'Portföy sayfasında varlıklarını, kâr/zarar durumunu ve performansını anlık takip edebilirsin. Burada denge, nakit oranı ve yoğunlaşma birlikte değerlendirilir.',
    tip: 'Farklı sektörlerden hisselerle çeşitlendirmeyi artırabilir, tek pozisyona aşırı yüklenmeyi azaltabilirsin.',
    targetPage: 'portfolio',
    pageLabel: 'Portföy',
  },
  {
    icon: '🤖',
    title: 'AI Koç ve Akademi',
    description: 'AI Koç risk, disiplin, sabır ve dengeyi davranışlarından çıkarır; Akademi ise bu sonuçların nedenini adım adım öğretir.',
    tip: 'İşlem davranışların üzerinden kişiselleştirilmiş ve açıklamalı geri bildirim alırsın.',
    targetPage: 'coach',
    pageLabel: 'AI Koç',
  },
];

interface AiCoachChatProps {
  currentPage: NavPage;
  onNavigate: (page: NavPage) => void;
}

export function AiCoachChat({ currentPage, onNavigate }: AiCoachChatProps) {
  const { isFirstTime, markTutorialCompleted, markTutorialSkipped, saveTutorialProgress, currentStep: savedStep } = useOnboarding();
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<'onboarding' | 'chat'>('onboarding');
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [waitingForNav, setWaitingForNav] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const autoOpenedRef = useRef(false);

  useEffect(() => {
    apiFetch(`${API}/api/ai/status`).then(r => r.ok ? r.json() : { aiEnabled: false }).then(d => setAiEnabled(d.aiEnabled ?? false)).catch(() => setAiEnabled(false));
  }, []);

  useEffect(() => {
    if (isFirstTime && !autoOpenedRef.current) {
      autoOpenedRef.current = true;
      setIsOpen(true);
    }
  }, [isFirstTime]);

  useEffect(() => {
    if (isFirstTime) {
      setMode('onboarding');
      setOnboardingStep(savedStep || 0);
    } else {
      setMode('chat');
      setMessages([{
        role: 'model',
        content: 'Merhaba. Ben Nori. Risk skorunun neden oluştuğunu, disiplin ve sabır dengesini, portföy yoğunluğunu ve uygunluk testini birlikte okuyabiliriz. Yatırım tavsiyesi vermem.'
      }]);
    }
  }, [isFirstTime, savedStep]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen, onboardingStep, waitingForNav]);

  useEffect(() => {
    if (waitingForNav) {
      const step = ONBOARDING_STEPS[onboardingStep];
      if (step.targetPage && currentPage === step.targetPage) {
        setWaitingForNav(false);
        advanceToNext();
      }
    }
  }, [currentPage, waitingForNav, onboardingStep]);

  const advanceToNext = async () => {
    if (onboardingStep < ONBOARDING_STEPS.length - 1) {
      const next = onboardingStep + 1;
      setOnboardingStep(next);
      await saveTutorialProgress(next);
    } else {
      await markTutorialCompleted();
      setMode('chat');
      setMessages([{
        role: 'model',
        content: 'Tebrikler! 🎉 Tüm adımları tamamladın. Artık Portfy\'yi kullanmaya başlayabilirsin. Sana nasıl yardımcı olabilirim?'
      }]);
    }
  };

  const handleOnboardingNext = () => {
    const step = ONBOARDING_STEPS[onboardingStep];
    if (step.targetPage && currentPage !== step.targetPage) {
      setWaitingForNav(true);
    } else {
      advanceToNext();
    }
  };

  const handleNavigateToPage = () => {
    const step = ONBOARDING_STEPS[onboardingStep];
    if (step.targetPage) {
      onNavigate(step.targetPage);
    }
  };

  const handleOnboardingSkip = async () => {
    await markTutorialSkipped();
    setMode('chat');
    setMessages([{
      role: 'model',
      content: 'Tanıtımı atladın. Dilersen daha sonra ayarlardan tekrar açabilirsin. Risk skoru, disiplin, sabır, denge ve canlı piyasalar hakkında sorularını sorabilirsin.'
    }]);
  };

  const handleSend = async (useAi = false) => {
    if (!input.trim() || isLoading) return;
    const userMsg = input.trim();
    setInput('');
    const nextHistory: Message[] = [...messages, { role: 'user', content: userMsg }];
    setMessages(nextHistory);
    setIsLoading(true);
    try {
      const r = await apiFetch(`${API}/api/ai-coach/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg, history: nextHistory, useAi })
      });
      if (!r.ok) throw new Error('API Error');
      const data = await r.json();
      setMessages(prev => [...prev, { role: 'model', content: data.reply }]);
    } catch {
      setMessages(prev => [...prev, { role: 'model', content: 'Sistemsel bir hata oluştu, lütfen tekrar deneyin.' }]);
    } finally {
      setIsLoading(false);
    }
  };

  const getChatIcon = (page: NavPage) => CHAT_ICON_BY_PAGE[page];

  const chatIconSrc = getChatIcon(currentPage);
  const coachAvatars = [img2, img3, img5, img4];

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-arena-primary to-indigo-600 text-white shadow-lg shadow-arena-primary/30 transition-transform hover:scale-105 group"
      >
        {chatIconSrc ? (
          <img src={chatIconSrc} alt="AI Koç Ikon" className={COACH_AVATAR_IMG_CLASS} />
        ) : (isFirstTime ? <Sparkles className="h-6 w-6" /> : <MessageSquare className="h-6 w-6" />)}
        <span className="absolute right-16 bg-white border border-arena-border px-3 py-1.5 rounded-lg text-xs font-semibold text-arena-text whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-md">
          {isFirstTime ? 'Başlangıç Rehberi' : 'AI Koç ile Sohbet'}
        </span>
        {isFirstTime && (
          <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-amber-400 border-2 border-white animate-pulse" />
        )}
      </button>
    );
  }

  const step = ONBOARDING_STEPS[onboardingStep];

  return (
    <div className="fixed bottom-6 right-6 z-50 flex h-[520px] max-h-[85vh] w-80 flex-col overflow-hidden rounded-2xl border border-arena-border bg-arena-bg shadow-2xl transition-all sm:w-96">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-slate-800 to-slate-700 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className="bg-white/15 rounded-md w-8 h-8 overflow-hidden">
            {mode === 'onboarding' ? (
              <div className="h-full w-full grid place-items-center">
                <Sparkles className="h-5 w-5 text-amber-300" />
              </div>
            ) : (
              chatIconSrc ? (
                <img src={chatIconSrc} alt="AI Koç" className={COACH_AVATAR_IMG_CLASS} />
              ) : (
                <div className="h-full w-full grid place-items-center">
                  <Bot className="h-5 w-5 text-white" />
                </div>
              )
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              {mode === 'onboarding' ? 'Başlangıç Rehberi' : 'Nori AI Koç'}
            </h3>
            <p className="text-[10px] text-slate-400 flex items-center gap-1">
              <span className={`w-1.5 h-1.5 rounded-full inline-block ${mode === 'onboarding' ? 'bg-amber-400' : aiEnabled ? 'bg-emerald-400' : 'bg-red-400'}`} />
              {mode === 'onboarding' ? 'Adım ' + (onboardingStep + 1) + '/' + ONBOARDING_STEPS.length : aiEnabled ? 'Kural + Manuel AI' : 'Kural Tabanlı'}
            </p>
          </div>
        </div>
        <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-white p-1">
          <X className="h-5 w-5" />
        </button>
      </div>

      {mode === 'onboarding' && (
        <div className="bg-gradient-to-br from-amber-500/10 to-orange-500/5 px-3 py-2 border-b border-amber-200/20">
          <p className="text-center text-[10px] font-medium text-amber-700">Platformu tanımak için adımları takip et</p>
        </div>
      )}

      {mode === 'chat' && (
        <div className="bg-arena-danger/10 px-3 py-2 border-b border-arena-danger/20">
          <p className="text-center text-[10px] font-medium text-arena-danger">SPK Uyarısı: Buradaki yorumlar yatırım tavsiyesi değildir.</p>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {mode === 'onboarding' ? (
          <div className="space-y-4 animate-fade-in">
            {/* Onboarding step card */}
            <div className="flex gap-3">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center">
                <Sparkles className="h-4 w-4 text-amber-600" />
              </div>
              <div className="p-4 rounded-2xl bg-white border border-arena-border/80 text-arena-text rounded-tl-sm shadow-sm">
                <div className="text-3xl mb-3">{step.icon}</div>
                <h4 className="text-base font-bold text-arena-text mb-2">{step.title}</h4>
                <p className="text-sm text-arena-textSecondary leading-relaxed mb-3">{step.description}</p>
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 mb-4">
                  <p className="text-xs text-blue-700 leading-relaxed">{step.tip}</p>
                </div>

                {/* Progress dots */}
                <div className="flex gap-1.5 mb-4">
                  {ONBOARDING_STEPS.map((_, idx) => (
                    <div
                      key={idx}
                      className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                        idx <= onboardingStep ? 'bg-arena-primary' : 'bg-arena-border'
                      }`}
                    />
                  ))}
                </div>

                {/* Action area */}
                {waitingForNav ? (
                  <div className="space-y-3">
                    <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200 rounded-xl p-4 text-center">
                      <ArrowRight className="h-6 w-6 text-indigo-500 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-indigo-800 mb-1">Şimdi <span className="underline decoration-dotted">{step.pageLabel}</span> sayfasına git</p>
                      <p className="text-xs text-indigo-600">Sayfaya gittiğinde otomatik olarak ilerleyeceksin</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleOnboardingSkip}
                        className="flex-1 px-3 py-2.5 text-xs font-medium text-slate-500 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors"
                      >
                        Atla
                      </button>
                      <button
                        onClick={handleNavigateToPage}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-sm font-semibold rounded-xl hover:from-indigo-700 hover:to-blue-700 transition-all active:scale-[0.97]"
                      >
                        Git
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    {step.targetPage && currentPage === step.targetPage ? (
                      <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                        <Check size={14} />
                        Bu sayfadasın
                      </div>
                    ) : (
                      <button
                        onClick={handleOnboardingSkip}
                        className="flex items-center gap-1.5 text-xs font-medium text-arena-textMuted hover:text-arena-text transition-colors"
                      >
                        <SkipForward size={14} />
                        Tutorial'ı Atla
                      </button>
                    )}

                    <button
                      onClick={handleOnboardingNext}
                      className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-arena-primary to-indigo-600 text-white text-sm font-semibold rounded-xl hover:from-indigo-600 hover:to-indigo-700 transition-all active:scale-[0.97] shadow-sm"
                    >
                      {onboardingStep === ONBOARDING_STEPS.length - 1 ? 'Tamamla 🎉' : 'Devam Et →'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Step dots navigation */}
            <div className="flex justify-center gap-1.5 pt-2 pb-1">
              {ONBOARDING_STEPS.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setOnboardingStep(idx)}
                  className={`w-2 h-2 rounded-full transition-all ${
                    idx === onboardingStep ? 'bg-arena-primary scale-125' : 'bg-arena-border hover:bg-arena-textMuted'
                  }`}
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                <div className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center overflow-hidden ${msg.role === 'user' ? 'bg-arena-textMuted/20' : 'bg-arena-primary/20'}`}>
                  {msg.role === 'user' ? <User className="h-4 w-4 text-arena-text" /> : <img src={coachAvatars[idx % coachAvatars.length]} alt="AI Koç" className={COACH_AVATAR_IMG_CLASS} />}
                </div>
                <div className={`p-3 rounded-2xl max-w-[80%] text-sm ${msg.role === 'user' ? 'bg-arena-primary text-white rounded-tr-sm' : 'bg-white border border-arena-border/50 text-arena-text rounded-tl-sm shadow-sm'}`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-9 h-9 rounded-full bg-arena-primary/20 overflow-hidden">
                  <img src={coachAvatars[messages.length % coachAvatars.length]} alt="AI Koç" className={COACH_AVATAR_IMG_CLASS} />
                </div>
                <div className="p-3 rounded-2xl bg-white border border-arena-border/50 text-arena-text rounded-tl-sm flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-arena-primary" />
                  <span className="text-xs text-arena-textMuted">Koç düşünüyor...</span>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      {mode === 'chat' && (
        <div className="p-3 border-t border-arena-border bg-white">
          <div className="flex items-center gap-2">
            <input
              type="text"
              className="arena-input flex-1 py-2.5 text-sm"
              placeholder="Koça bir soru sor..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend(false);
              }}
            />
            <button
              onClick={() => handleSend(true)}
              disabled={!input.trim() || isLoading || !aiEnabled}
              className="bg-violet-600 text-white p-2.5 rounded-xl hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              title="AI ile cevapla"
            >
              <Sparkles className="h-4 w-4" />
            </button>
            <button
              onClick={() => handleSend(false)}
              disabled={!input.trim() || isLoading}
              className="bg-arena-primary text-white p-2.5 rounded-xl hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              title="Kural tabanlı cevapla"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
