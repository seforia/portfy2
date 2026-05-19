import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { useFirebase, updateUserLanguage } from '../FirebaseContext';

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const { user, db } = useFirebase();
  const [currentLang, setCurrentLang] = useState(i18n.language);
  const [isOpen, setIsOpen] = useState(false);

  const changeLanguage = async (lng: string) => {
    i18n.changeLanguage(lng);
    setCurrentLang(lng);
    localStorage.setItem('language', lng);

    if (user && db) {
      try {
        await updateUserLanguage(db, user.uid, lng);
      } catch (error) {
        console.log('Error updating language preference:', error);
      }
    }

    setIsOpen(false);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition"
      >
        <Globe size={18} />
        <span className="text-sm font-medium">
          {currentLang === 'tr' ? 'Türkçe' : 'English'}
        </span>
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 bg-gray-800 rounded-lg shadow-lg overflow-hidden z-50">
          <button
            onClick={() => changeLanguage('tr')}
            className={`w-full text-left px-4 py-2 transition ${
              currentLang === 'tr'
                ? 'bg-blue-600 text-white'
                : 'hover:bg-gray-700 text-gray-100'
            }`}
          >
            🇹🇷 Türkçe
          </button>
          <button
            onClick={() => changeLanguage('en')}
            className={`w-full text-left px-4 py-2 transition ${
              currentLang === 'en'
                ? 'bg-blue-600 text-white'
                : 'hover:bg-gray-700 text-gray-100'
            }`}
          >
            🇬🇧 English
          </button>
        </div>
      )}
    </div>
  );
}
