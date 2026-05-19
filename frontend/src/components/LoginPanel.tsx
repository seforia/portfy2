import { useState, type FormEvent } from 'react';
import { Target } from 'lucide-react';

type LoginPanelProps = {
  onLogin: (username: string, initialCash: number) => void;
  loading?: boolean;
};

export function LoginPanel({ onLogin, loading }: LoginPanelProps) {
  const [username, setUsername] = useState('');
  const [cash, setCash] = useState(100000);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (username.trim().length < 2) return;
    onLogin(username.trim(), cash);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-arena-bg/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-arena-border bg-white shadow-card">
        <div className="bg-arena-hoverBg px-6 py-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-arena-primary/10">
            <Target className="h-7 w-7 text-arena-primary" />
          </div>
          <h2 className="text-2xl font-bold text-arena-text">Portfy'ye Hoş Geldin</h2>
          <p className="mt-2 text-sm text-arena-textSecondary">
            Finansal simülasyon ve analiz platformuna giriş yap.
          </p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-arena-textMuted">Kullanıcı Adı</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={32}
              className="arena-input w-full"
              placeholder="Örn: TradeMaster"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-arena-textMuted">Başlangıç Nakit (₺)</span>
            <input
              type="number"
              required
              min={100}
              max={100000000}
              step={100}
              className="arena-input w-full"
              value={cash}
              onChange={(e) => setCash(Number(e.target.value))}
            />
            <p className="mt-1 text-xs text-arena-textMuted">
              Portföyünün simüle edeceği nakit miktarını belirle.
            </p>
          </label>

          <button
            type="submit"
            disabled={loading || username.trim().length < 2}
            className="arena-btn arena-btn-primary w-full justify-center py-3 text-sm font-bold"
          >
            {loading ? 'Bağlanıyor...' : 'Meydan Oku'}
          </button>
        </form>
      </div>
    </div>
  );
}
