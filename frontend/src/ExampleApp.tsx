/**
 * ÖRNEK APP.TSX ENTEGRASYONU
 * 
 * Bu dosya, tüm yeni bileşenlerin (Firebase Auth, Tutorial, Chatbot, i18n, LanguageSwitcher)
 * nasıl entegre edileceğini gösterir.
 */

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useFirebase } from './FirebaseContext';
import { Tutorial } from './components/Tutorial';
import { AuthModal } from './components/AuthModal';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { ChatbotPanel } from './components/ChatbotPanel';
import { AppLayout } from './components/AppLayout';

export default function ExampleApp() {
  const { t } = useTranslation();
  const { user, loading } = useFirebase();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showChatbot, setShowChatbot] = useState(false);

  // Eğer user yoksa login modal'ı göster
  useEffect(() => {
    if (!loading && !user) {
      setShowAuthModal(true);
    }
  }, [user, loading]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-950">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  // Kullanıcı varsa Dashboard göster
  if (user) {
    return (
      <AppLayout title="Borsa Arena">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-gradient-to-br from-blue-900 to-purple-900 rounded-lg p-8 text-white">
                <h2 className="text-3xl font-bold mb-4">
                  {t('tutorial.welcome')}, {user.displayName || user.email}!
                </h2>
                <p className="text-gray-200 text-lg">
                  {t('tutorial.step1Desc')}
                </p>
              </div>

              {/* Tutorial Modal - İlk ziyarette gösterilir */}
              <Tutorial />

              {/* Dashboard Örneği */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
                  <h3 className="text-lg font-semibold text-white mb-2">
                    {t('dashboard.portfolio')}
                  </h3>
                  <p className="text-gray-400">
                    {t('dashboard.balance')}: $100,000
                  </p>
                </div>

                <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
                  <h3 className="text-lg font-semibold text-white mb-2">
                    {t('dashboard.performance')}
                  </h3>
                  <p className="text-green-400">
                    +5.2%
                  </p>
                </div>
              </div>
            </div>

            {/* Chatbot Sidebar */}
            <div className="lg:col-span-1">
              {showChatbot && (
                <div className="bg-gray-800 rounded-lg overflow-hidden border border-gray-700">
                  <button
                    onClick={() => setShowChatbot(false)}
                    className="w-full bg-gray-700 hover:bg-gray-600 text-white p-2 text-sm transition"
                  >
                    Kapat
                  </button>
                  <ChatbotPanel />
                </div>
              )}

              {!showChatbot && (
                <button
                  onClick={() => setShowChatbot(true)}
                  className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:opacity-90 text-white font-bold py-3 rounded-lg transition"
                >
                  💬 {t('chatbot.askBoul')}
                </button>
              )}
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  // Kullanıcı yoksa Auth Modal göster
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </div>
  );
}

/**
 * KULLANILACAK KAYNAKLAR:
 * 
 * 1. FirebaseProvider - main.tsx'de app'ı wrap et:
 *    <FirebaseProvider>
 *      <App />
 *    </FirebaseProvider>
 * 
 * 2. i18n Setup - main.tsx'de import et:
 *    import './i18nConfig'
 * 
 * 3. Bileşenler:
 *    - <Tutorial /> - İlk giriş yapanlar için
 *    - <AuthModal /> - Login/Signup
 *    - <LanguageSwitcher /> - Dil değiştirici
 *    - <ChatbotPanel /> - Boul AI Chatbot
 *    - <AppLayout /> - Header + Footer layout
 * 
 * 4. Hooks:
 *    - useFirebase() - Firebase instance ve user bilgisi
 *    - useTranslation() - i18n ve dil değiştirme
 * 
 * 5. Helper Functions:
 *    - createUserProfile(db, uid, email, displayName)
 *    - markTutorialCompleted(db, uid)
 *    - updateUserLanguage(db, uid, language)
 */
