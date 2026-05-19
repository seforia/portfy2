import { useState, type FormEvent } from 'react';
import { Banknote } from 'lucide-react';

type DepositModalProps = {
  onDeposit: (amount: number) => void;
  onClose: () => void;
  loading?: boolean;
};

export function DepositModal({ onDeposit, onClose, loading }: DepositModalProps) {
  const [amount, setAmount] = useState<number>(10000);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (amount <= 0) return;
    onDeposit(amount);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-arena-bg/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-arena-border bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-arena-border px-5 py-4">
          <h3 className="font-bold text-arena-text flex items-center gap-2">
            <Banknote className="h-5 w-5 text-arena-success" />
            Nakit Ekle
          </h3>
          <button type="button" onClick={onClose} className="text-arena-textMuted hover:text-arena-text">
            Kapat
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-arena-textMuted">Tutar (₺)</span>
            <input
              type="number"
              required
              min={100}
              max={10000000}
              step={100}
              className="arena-input w-full"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
          </label>

          <button
            type="submit"
            disabled={loading || amount <= 0}
            className="arena-btn bg-arena-success text-white hover:bg-emerald-600 w-full justify-center py-2.5 font-bold"
          >
            {loading ? 'İşleniyor...' : 'Nakit Ekle'}
          </button>
        </form>
      </div>
    </div>
  );
}
