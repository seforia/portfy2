import { ReactNode } from 'react';
import { LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFirebase } from '../FirebaseContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface AppLayoutProps {
  children: ReactNode;
  title?: string;
}

export function AppLayout({ children, title }: AppLayoutProps) {
  const { t } = useTranslation();
  const { user, logout } = useFirebase();

  return (
    <div className="bg-gray-950 min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-gradient-to-r from-gray-900 to-gray-800 border-b border-gray-700 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-white">
              {title || 'Portfy'}
            </h1>
            {user && (
              <p className="text-sm text-gray-400 mt-1">{user.email}</p>
            )}
          </div>

          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            
            {user && (
              <button
                onClick={logout}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition"
              >
                <LogOut size={18} />
                {t('auth.logout')}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 border-t border-gray-700 py-4 text-center text-gray-400 text-sm">
        <p>© 2024 Portfy - {t('dashboard.trades')}</p>
      </footer>
    </div>
  );
}
