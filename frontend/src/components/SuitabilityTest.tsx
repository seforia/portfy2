import { useState, useEffect } from 'react';
import { apiFetch } from '../api';
import { ShieldCheck, ClipboardCheck, AlertTriangle, RefreshCw, ArrowLeft } from 'lucide-react';
import { Panel } from './DashboardPanels';
import type { SuitabilityQuestion, SuitabilityResult, DashboardData } from '../types';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

type SuitabilityTestProps = {
  data?: DashboardData;
  onBack?: () => void;
};

const profileColors: Record<string, string> = {
  'Muhafazakar': 'bg-emerald-500',
  'Dengeli': 'bg-blue-500',
  'Agresif': 'bg-amber-500',
  'Spekülatif': 'bg-rose-500',
};

const riskLevelLabels: Record<string, string> = {
  'dusuk': 'Düşük Risk',
  'orta': 'Orta Risk',
  'yuksek': 'Yüksek Risk',
  'cok_yuksek': 'Çok Yüksek Risk',
};

export function SuitabilityTest({ data, onBack }: SuitabilityTestProps) {
  const [questions, setQuestions] = useState<SuitabilityQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SuitabilityResult | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (data?.suitability) {
      setResult(data.suitability);
      setLoading(false);
      return;
    }
    loadQuestions();
  }, []);

  async function loadQuestions() {
    setLoading(true);
    setError('');
    try {
      const r = await apiFetch(`${API}/api/suitability/questions`);
      if (!r.ok) throw new Error('Sorular yüklenemedi');
      setQuestions(await r.json());
    } catch {
      setError('Sunucuya bağlanılamadı. Lütfen daha sonra tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  }

  function setAnswer(questionId: string, value: string) {
    setAnswers(prev => ({ ...prev, [questionId]: value }));
  }

  async function handleSubmit() {
    const unanswered = questions.filter(q => !answers[q.id]);
    if (unanswered.length > 0) {
      setError(`Lütfen tüm soruları cevaplayın. (${unanswered.length} soru kaldı)`);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const r = await apiFetch(`${API}/api/suitability/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      if (!r.ok) throw new Error('Gönderilemedi');
      setResult(await r.json());
    } catch {
      setError('Test sonuçları gönderilemedi. Lütfen tekrar deneyin.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setResult(null);
    setAnswers({});
    setError('');
    loadQuestions();
  }

  const allAnswered = questions.length > 0 && questions.every(q => answers[q.id]);

  if (loading) {
    return (
      <div className="p-4 lg:p-8 max-w-3xl mx-auto animate-fade-in">
        <div className="flex items-center justify-center py-20">
          <RefreshCw className="h-8 w-8 animate-spin text-arena-primary" />
          <span className="ml-3 text-lg text-arena-textMuted">Uygunluk testi yükleniyor...</span>
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="p-4 lg:p-8 max-w-3xl mx-auto animate-fade-in">
        <Panel title="Resmi Uygunluk Testi Sonucu" subtitle="Risk profiliniz ve uygun ürün grupları belirlendi" icon={<ShieldCheck className="h-5 w-5" />}>
          <div className="space-y-6">
            <div className="flex flex-col items-center gap-4 py-6">
              <div className={`h-20 w-20 rounded-full ${profileColors[result.profile] || 'bg-gray-500'} flex items-center justify-center shadow-lg`}>
                <span className="text-3xl font-bold text-white">{result.profile[0]}</span>
              </div>
              <div className="text-center">
                <h3 className="text-2xl font-bold text-arena-text">{result.profile}</h3>
                <p className="text-sm text-arena-textMuted">{riskLevelLabels[result.riskLevel] || result.riskLevel}</p>
              </div>
            </div>

            <div className="rounded-xl border border-arena-border bg-arena-hoverBg p-4">
              <p className="text-sm text-arena-text leading-relaxed">{result.description}</p>
            </div>

            {result.recommendedProducts?.length ? (
              <div className="rounded-xl border border-arena-border p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-arena-textMuted">Uygun ürün grupları</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {result.recommendedProducts.map((product) => (
                    <span key={product} className="rounded-full border border-arena-primary/20 bg-arena-primary/10 px-3 py-1.5 text-xs font-medium text-arena-primary">
                      {product}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-arena-border p-4 text-center">
                <p className="text-xs text-arena-textMuted uppercase tracking-wide font-semibold">Puanınız</p>
                <p className="mt-1 text-3xl font-bold text-arena-text">{result.totalScore} / {result.maxScore}</p>
              </div>
              <div className="rounded-xl border border-arena-border p-4 text-center">
                <p className="text-xs text-arena-textMuted uppercase tracking-wide font-semibold">Risk Seviyesi</p>
                <div className="mt-2 flex items-center justify-center gap-2">
                  <div className={`h-3 w-3 rounded-full ${result.riskLevel === 'dusuk' ? 'bg-emerald-500' : result.riskLevel === 'orta' ? 'bg-yellow-500' : result.riskLevel === 'yuksek' ? 'bg-orange-500' : 'bg-red-500'}`} />
                  <p className="text-lg font-bold text-arena-text">{riskLevelLabels[result.riskLevel] || result.riskLevel}</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-arena-border p-4">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <p className="text-sm font-semibold text-arena-text">Resmi Uyarı</p>
              </div>
              <p className="text-xs text-arena-textMuted leading-relaxed">
                Bu test, yatırımcının bilgi, deneyim, risk toleransı ve işlem davranışını değerlendirmek için hazırlanmıştır.
                Sonuçlar yalnızca bilgilendirme amaçlıdır ve yatırım tavsiyesi niteliği taşımaz.
                Nihai kararları kendi araştırmanız ve yetkili danışman görüşüyle vermelisiniz.
              </p>
            </div>

            <div className="flex gap-3">
              <button onClick={handleReset} className="arena-btn arena-btn-ghost flex-1 justify-center">
                <RefreshCw className="h-4 w-4 mr-1" />
                Testi Tekrarla
              </button>
              {onBack && (
                <button onClick={onBack} className="arena-btn arena-btn-primary flex-1 justify-center">
                  <ArrowLeft className="h-4 w-4 mr-1" />
                  Panoya Dön
                </button>
              )}
            </div>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8 max-w-3xl mx-auto animate-fade-in">
      <Panel title="Resmi Yatırımcı Uygunluk Testi" subtitle="Risk profilinizi ve ürün uygunluğunu değerlendirin" icon={<ClipboardCheck className="h-5 w-5" />}>
        <div className="space-y-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <p className="font-semibold mb-1">Resmi Bilgilendirme</p>
            <p>
              Bu test, yatırımcının bilgi düzeyi, deneyimi, risk toleransı ve işlem alışkanlıklarını
              değerlendirmek amacıyla hazırlanmıştır. Soruları gerçek davranışlarınıza göre cevaplamanız,
              daha doğru bir profil sonucu üretir.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="space-y-5">
            {questions.map((q, idx) => (
              <div key={q.id} className="rounded-xl border border-arena-border p-4">
                <p className="mb-3 text-sm font-semibold text-arena-text">
                  <span className="text-arena-primary mr-1.5">{idx + 1}.</span>
                  {q.question}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors ${
                        answers[q.id] === opt.value
                          ? 'border-arena-primary bg-indigo-50 text-arena-primary font-medium'
                          : 'border-arena-border text-arena-textSecondary hover:bg-arena-hoverBg'
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        value={opt.value}
                        checked={answers[q.id] === opt.value}
                        onChange={() => setAnswer(q.id, opt.value)}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      {opt.label}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-t border-arena-border pt-4">
            <p className="text-xs text-arena-textMuted">
              {Object.keys(answers).length} / {questions.length} soru cevaplandı
            </p>
            <button
              onClick={handleSubmit}
              disabled={!allAnswered || submitting}
              className="arena-btn arena-btn-primary"
            >
              {submitting ? 'Değerlendiriliyor...' : 'Testi Gönder'}
            </button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
