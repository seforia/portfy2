import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';
import { useFirebase, createUserProfile, updateUserProfile } from '../FirebaseContext';
import { Mail, Lock, Eye, EyeOff, LogIn, Target, ArrowRight } from 'lucide-react';

interface FirebaseLoginProps {
  onAuthSuccess: (uid: string, displayName?: string) => Promise<void>;
  onGuestLogin: () => Promise<void>;
  loading?: boolean;
}

export function FirebaseLogin({ onAuthSuccess, onGuestLogin, loading = false }: FirebaseLoginProps) {
  const { t, i18n } = useTranslation();
  const { auth, db } = useFirebase();
  
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !db) return;

    setIsLoading(true);
    setError('');

    try {
      if (isSignUp) {
        if (displayName.trim().length < 2) {
          setError('Display name must be at least 2 characters');
          setIsLoading(false);
          return;
        }

        const result = await createUserWithEmailAndPassword(auth, email, password);
        await createUserProfile(db, result.user.uid, email, displayName);
        await updateUserProfile(db, result.user.uid, {
          initialCash: 100000,
          language: i18n.language
        });
        
        await onAuthSuccess(result.user.uid, displayName);
      } else {
        const result = await signInWithEmailAndPassword(auth, email, password);
        await onAuthSuccess(result.user.uid);
      }
    } catch (err: any) {
      const errorMap: Record<string, string> = {
        'auth/email-already-in-use': 'This email is already registered',
        'auth/weak-password': 'Password must be at least 6 characters',
        'auth/invalid-email': 'Invalid email address',
        'auth/user-not-found': 'Email not found',
        'auth/wrong-password': 'Incorrect password',
      };
      setError(errorMap[err.code] || err.message || 'Authentication error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    if (!auth || !db) return;

    setIsLoading(true);
    setError('');

    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      await createUserProfile(
        db,
        result.user.uid,
        result.user.email || '',
        result.user.displayName || undefined
      );
      await updateUserProfile(db, result.user.uid, {
        initialCash: 100000,
        language: i18n.language,
        photoURL: result.user.photoURL || undefined
      });
      
      await onAuthSuccess(result.user.uid, result.user.displayName || undefined);
    } catch (err: any) {
      setError(err.message || 'Google authentication error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    setIsLoading(true);
    setError('');
    try {
      await onGuestLogin();
    } catch (err: any) {
      setError('Guest login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-arena-bg/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-arena-border bg-white shadow-2xl">
        {/* Header */}
        <div className="bg-gradient-to-r from-arena-primary to-blue-600 px-6 py-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white/20">
            <Target className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white">Portfy</h1>
          <p className="mt-2 text-sm text-white/90">
            Finansal simülasyon ve analiz platformu
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleEmailAuth} className="space-y-5 p-6">
          <div>
            <h2 className="text-lg font-bold text-arena-text mb-6">
              {isSignUp ? 'Hesap Oluştur' : 'Giriş Yap'}
            </h2>
          </div>

          {/* Email */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-arena-textMuted mb-2">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-arena-textMuted" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="arena-input w-full pl-10"
                placeholder="ornek@email.com"
                disabled={isLoading}
                required
              />
            </div>
          </div>

          {/* Display Name (Sign Up Only) */}
          {isSignUp && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-arena-textMuted mb-2">
                Kullanıcı Adı
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="arena-input w-full"
                placeholder="TradeMaster"
                disabled={isLoading}
                minLength={2}
                maxLength={32}
                required={isSignUp}
              />
            </div>
          )}

          {/* Password */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-arena-textMuted mb-2">
              Şifre
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-arena-textMuted" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="arena-input w-full pl-10 pr-10"
                placeholder="••••••••"
                disabled={isLoading}
                minLength={isSignUp ? 6 : 1}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                disabled={isLoading}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-arena-textMuted hover:text-arena-text"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {isSignUp && (
              <p className="mt-1 text-xs text-arena-textMuted">
                Minimum 6 karakter gerekli
              </p>
            )}
          </div>

          {/* Error Message */}
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-3">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading || loading}
            className="arena-btn arena-btn-primary w-full justify-center py-3 text-sm font-bold group"
          >
            {isLoading ? (
              'Bağlanıyor...'
            ) : (
              <>
                <LogIn size={18} />
                {isSignUp ? 'Hesap Oluştur' : 'Giriş Yap'}
              </>
            )}
          </button>
        </form>

        {/* Divider */}
        <div className="px-6">
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-arena-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2 text-arena-textMuted">veya</span>
            </div>
          </div>
        </div>

        {/* Social & Guest Buttons */}
        <div className="space-y-3 px-6 py-4">
          {/* Google Sign-In */}
          <button
            type="button"
            onClick={handleGoogleAuth}
            disabled={isLoading || loading}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-arena-border bg-white px-4 py-2.5 font-semibold text-arena-text hover:bg-arena-hoverBg transition disabled:opacity-50"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Google ile Giriş
          </button>

          {/* Guest Login */}
          <button
            type="button"
            onClick={handleGuestLogin}
            disabled={isLoading || loading}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-arena-border bg-arena-hoverBg px-4 py-2.5 font-semibold text-arena-text hover:bg-arena-border transition disabled:opacity-50"
          >
            <ArrowRight size={18} />
            Demo Modu (Misafir)
          </button>
        </div>

        {/* Toggle Sign Up / Sign In */}
        <div className="border-t border-arena-border px-6 py-4 text-center">
          <p className="text-sm text-arena-textMuted">
            {isSignUp ? 'Zaten hesabın var mı? ' : 'Hesabın yok mu? '}
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setError('');
              }}
              disabled={isLoading}
              className="font-semibold text-arena-primary hover:text-arena-primary/80 transition"
            >
              {isSignUp ? 'Giriş Yap' : 'Kayıt Ol'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
