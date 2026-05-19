import { useState } from 'react';
import { useAuth } from '../AuthContext';
import { useFirebase, createUserProfile, updateUserProfile } from '../FirebaseContext';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { Mail, Lock, User, Eye, EyeOff, Globe, ChevronRight, ShieldCheck, TrendingUp, Sparkles } from 'lucide-react';
import { Logo } from './Logo';

interface LoginScreenProps {
  onSuccess?: () => void;
}

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const { login, register, guestLogin, loginWithFirebaseUser } = useAuth();
  const { auth, db } = useFirebase();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'register') {
        await register(email, password, displayName);
        await login(email, password);
      } else {
        await login(email, password);
      }
      onSuccess?.();
    } catch (err: any) {
      setError(err.message || 'Bir hata oluştu');
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = async () => {
    setError('');
    setBusy(true);
    try {
      await guestLogin();
      onSuccess?.();
    } catch (err: any) {
      setError(err.message || 'Giriş başarısız');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    if (!auth) {
      setError('Firebase bağlantısı hazır değil');
      return;
    }

    setError('');
    setBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const googleDisplayName = result.user.displayName || result.user.email?.split('@')[0] || 'Google Kullanıcı';

      if (db) {
        await createUserProfile(db, result.user.uid, result.user.email || '', result.user.displayName || undefined);
        await updateUserProfile(db, result.user.uid, {
          initialCash: 100000,
          language: localStorage.getItem('language') || 'tr',
          photoURL: result.user.photoURL || undefined,
        });
      }

      await loginWithFirebaseUser({
        uid: result.user.uid,
        email: result.user.email || '',
        displayName: googleDisplayName,
      });
      onSuccess?.();
    } catch (err: any) {
      setError(err.message || 'Google ile giriş başarısız');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(59,130,246,0.22),transparent_40%),radial-gradient(circle_at_88%_86%,rgba(16,185,129,0.2),transparent_35%),linear-gradient(135deg,#020617_0%,#0f172a_50%,#111827_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.08)_1px,transparent_1px)] bg-[size:36px_36px] opacity-20" />
      </div>

      <div className="relative z-10 mx-auto grid min-h-screen w-full max-w-7xl grid-cols-1 items-center gap-10 px-4 py-6 lg:grid-cols-2 lg:px-8 lg:py-10">
        <section className="hidden lg:block">
          <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-white/5 p-10 backdrop-blur-xl shadow-[0_30px_80px_rgba(2,6,23,0.5)]">
            <div className="mb-8 inline-flex rounded-2xl border border-white/15 bg-white/5 px-4 py-3">
              <Logo />
            </div>

            <h2 className="text-4xl font-display font-bold leading-tight text-white">
              Yatırım davranışını ilk günden anlaşılır hale getir.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-300">
              Portfy ile kayıt olur olmaz puanların, risk profilin ve koç açıklamaların hazır olur. İlk girişte sana neyin neden söylendiğini açıkça gösterir; böylece platformu tahmin etmeden kullanırsın.
            </p>

            <div className="mt-8 space-y-3">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-slate-200">
                <ShieldCheck className="h-5 w-5 text-emerald-300" />
                <span className="text-sm font-medium">Güvenli oturum, kişisel ilerleme ve kayıtlı başlangıç durumu</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-slate-200">
                <TrendingUp className="h-5 w-5 text-blue-300" />
                <span className="text-sm font-medium">Sanal portföy, risk skoru ve davranış açıklamaları tek yerde</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-slate-200">
                <Sparkles className="h-5 w-5 text-cyan-300" />
                <span className="text-sm font-medium">Türkçe AI koçtan neden-sonuç ilişkili geri bildirim</span>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-xl">
          <div className="overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-[0_24px_64px_rgba(15,23,42,0.3)]">
            <div className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-500 px-6 py-6 sm:px-8">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.35),transparent_50%)]" />
              <div className="relative flex items-center justify-between gap-4">
                <div className="inline-flex rounded-2xl border border-white/30 bg-white/15 px-3 py-2 backdrop-blur-sm">
                  <Logo collapsed />
                </div>
                <div className="text-right text-white/90">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em]">Hos Geldin</p>
                  <p className="text-sm font-medium text-white">Portfy Giris Paneli</p>
                </div>
              </div>
            </div>

            <div className="px-5 py-6 sm:px-8 sm:py-8">
              <div className="mb-5 rounded-2xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-sm text-slate-700">
                <span className="font-semibold text-blue-700">İlk kez giriş yapıyorsan:</span> önce profil, risk, disiplin, sabır ve denge açıklamalarını oku; sonra işlemlere geç.
              </div>

            {/* Mode Selector */}
              <div className="mb-6 flex gap-2 rounded-xl bg-slate-100 p-1.5">
              <button
                onClick={() => { setMode('login'); setError(''); }}
                  className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-all ${
                  mode === 'login'
                      ? 'bg-white text-blue-600 shadow-md'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                Giriş
              </button>
              <button
                onClick={() => { setMode('register'); setError(''); }}
                  className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-all ${
                  mode === 'register'
                      ? 'bg-white text-blue-600 shadow-md'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                Kayıt
              </button>
            </div>

            {/* Social Login Buttons */}
              <div className="mb-6 space-y-2">
              <button
                type="button"
                onClick={handleGoogle}
                disabled={busy}
                  className="group flex w-full items-center justify-center gap-3 rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition-all hover:border-blue-400 hover:bg-blue-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {/* Google SVG Logo */}
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>Google ile Devam Et</span>
              </button>
            </div>

            {/* Divider */}
              <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-slate-500 font-medium">veya</span>
              </div>
            </div>

            {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
              {/* Display Name (Register only) */}
              {mode === 'register' && (
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Kullanıcı Adı
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full rounded-lg border-2 border-slate-200 pl-11 pr-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      placeholder="TradeMaster"
                      minLength={2}
                      maxLength={32}
                      required
                      disabled={busy}
                    />
                  </div>
                </div>
              )}

              {/* Email */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Email Adresiniz
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border-2 border-slate-200 pl-11 pr-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    placeholder="ornek@gmail.com"
                    required
                    disabled={busy}
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Şifre
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border-2 border-slate-200 pl-11 pr-11 py-2.5 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    placeholder="••••••••"
                    minLength={mode === 'register' ? 6 : 1}
                    required
                    disabled={busy}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {mode === 'register' && (
                  <p className="mt-1.5 text-xs text-slate-500">En az 6 karakter</p>
                )}
              </div>

              {/* Error Message */}
              {error && (
                <div className="rounded-lg bg-red-50 border-2 border-red-200 px-4 py-3">
                    <p className="text-sm font-medium text-red-700">{error}</p>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={busy}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/30 transition-all hover:from-blue-700 hover:to-blue-800 hover:shadow-blue-500/40 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    {mode === 'login' ? 'Giriş yapılıyor...' : 'Kaydediliyor...'}
                  </span>
                ) : (
                  <>
                    {mode === 'login' ? 'Giriş Yap' : 'Hesap Oluştur'}
                    <ChevronRight size={18} />
                  </>
                )}
              </button>
            </form>

            {/* Guest Login */}
            <button
              type="button"
              onClick={handleGuest}
              disabled={busy}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Globe size={18} />
              Demo Modu (Misafir)
            </button>

            {/* Info text */}
              <p className="mt-6 text-center text-xs leading-relaxed text-slate-500">
              Hesabınızı oluşturarak veya oturum açarak Portfy <br /> Kullanıcı Sözleşmesini kabul etmiş olursunuz.
            </p>

              <p className="mt-4 text-center text-xs text-slate-400">
                Verileriniz guvenli baglanti ve sifreleme ile korunur.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
