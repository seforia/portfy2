import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut
} from 'firebase/auth';
import { useFirebase, createUserProfile, updateUserLanguage } from '../FirebaseContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const { t } = useTranslation();
  const { auth, db } = useFirebase();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;

    setLoading(true);
    setError('');

    try {
      if (isSignUp) {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        if (db) {
          await createUserProfile(db, result.user.uid, email);
          await updateUserLanguage(db, result.user.uid, localStorage.getItem('language') || 'tr');
        }
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'Authentication error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    if (!auth) return;

    setLoading(true);
    setError('');

    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      if (db) {
        await createUserProfile(
          db,
          result.user.uid,
          result.user.email || '',
          result.user.displayName || undefined
        );
        await updateUserLanguage(db, result.user.uid, localStorage.getItem('language') || 'tr');
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'Google authentication error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-gray-900 rounded-lg shadow-xl max-w-md w-full mx-4 overflow-hidden">
        <div className="bg-gradient-to-r from-purple-600 to-blue-600 p-6 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-white">
            {isSignUp ? t('auth.createAccount') : t('auth.welcomeBack')}
          </h2>
          <button onClick={onClose} className="text-white hover:bg-white/20 p-2 rounded">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleEmailAuth} className="p-6 space-y-4">
          <div>
            <label className="block text-gray-300 text-sm mb-2">{t('auth.email')}</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-gray-800 text-white px-4 py-2 rounded border border-gray-700 focus:border-blue-500 focus:outline-none"
              disabled={loading}
              required
            />
          </div>

          <div>
            <label className="block text-gray-300 text-sm mb-2">{t('auth.password')}</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full bg-gray-800 text-white px-4 py-2 rounded border border-gray-700 focus:border-blue-500 focus:outline-none"
              disabled={loading}
              required
            />
          </div>

          {error && (
            <div className="bg-red-900/30 text-red-300 text-sm p-3 rounded border border-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-2 rounded transition"
          >
            {loading ? t('common.loading') : (isSignUp ? t('auth.signup') : t('auth.login'))}
          </button>
        </form>

        <div className="px-6 py-4 border-t border-gray-700 space-y-3">
          <button
            onClick={handleGoogleAuth}
            disabled={loading}
            className="w-full bg-white hover:bg-gray-100 disabled:opacity-50 text-gray-900 font-bold py-2 rounded transition flex items-center justify-center gap-2"
          >
            <span className="text-xl">🔐</span>
            {t('auth.loginWithGoogle')}
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-blue-400 hover:text-blue-300 text-sm"
            >
              {isSignUp ? t('auth.haveAccount') : t('auth.noAccount')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
