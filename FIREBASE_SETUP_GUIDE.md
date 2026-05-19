# Borsa Arena - Firebase & Multi-Language Setup Guide

Bu rehber, Borsa Arena uygulamasındaki yeni Firebase kimlik doğrulama, Tutorial ekranı, Chatbot, ve Türkçe/İngilizce çok dilli desteğinin nasıl kurulacağını açıklar.

## 🎯 Yeni Özellikler

### 1. **Çok Dilli Destek (i18n)**
- ✅ Türkçe ve İngilizce tam destek
- ✅ localStorage + Firebase Firestore'da dil tercihini sakla
- ✅ Tüm UI metinleri çevrilmiş

### 2. **Firebase Authentication**
- ✅ Email/Şifre ile kayıt ve giriş
- ✅ Google ile giriş
- ✅ User profil otomatik oluşturma
- ✅ Oturum kalıcılığı (browserLocalPersistence)

### 3. **Tutorial Ekranı**
- ✅ İlk giriş yapan kullanıcılar için 5 adımlı etkileşimli tutorial
- ✅ Boul karakteri ile tanışma
- ✅ Firestore'da `tutorialCompleted` flag'i
- ✅ Atla / İleri / Geri navigasyonu

### 4. **Chatbot Panel**
- ✅ Boul AI Koçu ile sohbet
- ✅ Gemini API entegrasyonu (backend)
- ✅ Mesaj geçmişi
- ✅ Gerçek zamanlı yazılı ve türkçe/ingilizce desteği

---

## 📋 Kurulum Adımları

### Step 1: Node Paketlerini Yükle

```bash
cd frontend
npm install firebase i18next react-i18next
```

### Step 2: Firebase Projesi Oluştur

1. [Firebase Console](https://console.firebase.google.com/) adresine git
2. Yeni proje oluştur: "Borsa Arena"
3. **Authentication** > **Sign-in method**:
   - Email/Password etkinleştir
   - Google Sign-In etkinleştir
4. **Firestore Database** oluştur (test mode ile başlayabilirsin)

### Step 3: Firebase Yapılandırmasını Ekle

`.env` dosyasını oluştur (frontend klasöründe):

```env
VITE_API_URL=http://localhost:8000
VITE_APP_NAME=Borsa Arena

# Firebase Configuration
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_firebase_auth_domain
VITE_FIREBASE_PROJECT_ID=your_firebase_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_firebase_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_firebase_messaging_sender_id
VITE_FIREBASE_APP_ID=your_firebase_app_id
VITE_GEMINI_API_KEY=your_gemini_api_key
```

Firebase değerlerini bulma:
- Firebase Console > Proje Ayarları > Web uygulaması config değerlerinden kopyala

### Step 4: Firestore Security Rules (İsteğe bağlı)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth.uid == userId;
    }
  }
}
```

---

## 📁 Dosya Yapısı

```
frontend/src/
├── i18nConfig.ts              # i18n yapılandırması (Türkçe/İngilizce)
├── FirebaseContext.tsx        # Firebase context ve yardımcı fonksiyonlar
├── main.tsx                   # i18n ve Firebase Provider'ı wrap eden
├── components/
│   ├── Tutorial.tsx           # Tutorial/Onboarding modal
│   ├── ChatbotPanel.tsx       # Boul AI Chatbot
│   ├── AuthModal.tsx          # Login/Signup modal
│   └── LanguageSwitcher.tsx   # Dil seçim butonu
└── App.tsx                    # Ana uygulama (Tutorial + AuthModal + LanguageSwitcher entegrasyonu)
```

---

## 🚀 Kullanım

### App.tsx'de Entegrasyon

```tsx
import { Tutorial } from './components/Tutorial';
import { AuthModal } from './components/AuthModal';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { ChatbotPanel } from './components/ChatbotPanel';
import { useFirebase } from './FirebaseContext';
import { useTranslation } from 'react-i18next';

export default function App() {
  const { user, loading } = useFirebase();
  const { i18n } = useTranslation();
  const [showAuthModal, setShowAuthModal] = useState(false);

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      {/* Navigation */}
      <nav className="flex justify-between items-center p-4 bg-gray-900">
        <h1>Borsa Arena</h1>
        <div className="flex gap-4 items-center">
          <LanguageSwitcher />
          {user ? (
            <button onClick={() => logout()}>Logout</button>
          ) : (
            <button onClick={() => setShowAuthModal(true)}>Login</button>
          )}
        </div>
      </nav>

      {/* Modals & Panels */}
      {!user && <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />}
      {user && <Tutorial />}
      {user && <ChatbotPanel />}

      {/* Main Content */}
      <main className="p-6">
        {user ? (
          <div>Merhaba, {user.email}!</div>
        ) : (
          <div>Lütfen giriş yapın</div>
        )}
      </main>
    </div>
  );
}
```

---

## 🔐 Firebase Security Rules

### Temel Firestore Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Kullanıcı profili - sadece kendisinin okuması ve yazması mümkün
    match /users/{userId} {
      allow read, write: if request.auth.uid == userId;
    }
    
    // Chat mesajları (opsiyonel)
    match /chats/{chatId} {
      allow read, write: if request.auth != null;
    }
  }
}
```

---

## 🌍 Dil Değiştirme

Uygulamada kullanıcı dil değiştirebilir:
1. Header'daki dil düğmesine tıkla
2. Dil seçimini yap (Türkçe / English)
3. Tüm UI anında güncellenir
4. Tercih Firestore'da kaydedilir

---

## 📝 Backend - Chatbot Endpoint

Zaten `/api/ai-coach/chat` endpoint'i var. İstek formatı:

```json
{
  "message": "Portföyümü nasıl çeşitlendirmeliyim?",
  "history": [
    {
      "role": "user",
      "content": "Merhaba!"
    },
    {
      "role": "assistant",
      "content": "Merhaba! Borsa ve yatırım hakkında her şeyde yardımcı olmak için buradayım."
    }
  ]
}
```

Yanıt:
```json
{
  "reply": "Portföy çeşitlendirmesi için..."
}
```

---

## 🔧 Firestore Collections Yapısı

### `users` Collection

```
users/{uid}
  ├── email: string
  ├── displayName: string
  ├── createdAt: timestamp
  ├── tutorialCompleted: boolean
  ├── language: string ("tr" | "en")
  └── profile: object
      ├── riskProfile: string
      └── ...
```

---

## 🆘 Sorun Çözme

### Firebase bağlantısı başarısız
- `.env` dosyasındaki Firebase yapılandırmasını kontrol et
- Firebase Console'da API key'inin etkinleştirilmiş olduğundan emin ol

### Dil değişimi çalışmıyor
- localStorage'ı temizle: `localStorage.clear()`
- Browser'ı yenile

### Tutorial gösterilmiyor
- Firestore kurallarının `tutorialCompleted` alanını oluşturmasına izin verdiğinden emin ol
- Firestore test modunda başlamışsa güvenlik kuralları ayarla

---

## 📚 Referanslar

- [Firebase Documentation](https://firebase.google.com/docs)
- [i18next Documentation](https://www.i18next.com/)
- [React-i18next](https://react.i18next.com/)

---

**Geliştirmeler 🎉:**
- Türkçe ve İngilizce tam desteği
- Firebase OAuth entegrasyonu
- Tutorial onboarding sistemi
- Boul AI Chatbot entegrasyonu
- Dil seçimi Firestore'da saklama

