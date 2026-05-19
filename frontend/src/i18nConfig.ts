import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  tr: {
    translation: {
      common: {
        language: "Dil",
        turkish: "Türkçe",
        english: "English",
        logout: "Çıkış Yap",
        loading: "Yükleniyor...",
        error: "Hata",
        success: "Başarılı",
        cancel: "İptal",
        confirm: "Onayla",
        close: "Kapat"
      },
      auth: {
        login: "Giriş Yap",
        loginWithGoogle: "Google ile Giriş Yap",
        loginWithEmail: "E-Mail ile Giriş Yap",
        logout: "Çıkış Yap",
        email: "E-Mail Adresi",
        password: "Şifre",
        passwordConfirm: "Şifre Tekrar",
        signup: "Kayıt Ol",
        forgotPassword: "Şifremi Unuttum",
        rememberMe: "Beni Hatırla",
        noAccount: "Hesabın yok mu?",
        haveAccount: "Zaten hesabın var mı?",
        welcomeBack: "Hoş Geldiniz!",
        createAccount: "Hesap Oluştur"
      },
      tutorial: {
        welcome: "Hoş Geldiniz!",
        step1Title: "🎯 Portfy'ye Hoş Geldiniz",
        step1Desc: "Portfy'de canlı BIST hisseleri, NASDAQ, varantlar, fonlar, kripto ve emtia verilerini tek bir ekranda takip edebilirsiniz.",
        step1Tip: "💡 İpucu: Önce ana sayfadaki canlı piyasa özetini kontrol edin.",
        step2Title: "📈 Canlı Piyasaları Keşfedin",
        step2Desc: "Piyasalar ekranında fiyatları filtreleyin, sıralayın ve en çok hareket eden varlıkları görün. Varantlar ve büyük hisseler ayrı ayrı takip edilir.",
        step2Tip: "💡 İpucu: En çok yükselenleri ve yüksek hacimli varlıkları birlikte inceleyin.",
        step3Title: "🧾 Uygunluk Testini Tamamlayın",
        step3Desc: "Resmi uygunluk testi, risk profilinizi ve hangi yatırım araçlarının size daha uygun olduğunu belirlemeye yardımcı olur.",
        step3Tip: "💡 İpucu: Soruları gerçek yatırım davranışınıza göre cevaplayın.",
        step4Title: "📊 Portföyünüzü Yönetin",
        step4Desc: "Portföy sayfasında varlıklarınızı, kâr/zarar durumunuzu ve performansınızı takip edin. Çeşitlendirme stratejinizi burada geliştirebilirsiniz.",
        step4Tip: "💡 İpucu: Farklı sektörlerden hisseler eklemek portföyünüzü dengeler.",
        step5Title: "🤖 AI Koç ve Akademi",
        step5Desc: "AI Koç, işlem davranışlarınızı analiz eder; Akademi ise temel ve ileri seviye yatırım konularını öğretir.",
        step5Tip: "💡 İpucu: Düzenli kontrol ederek hem bilgi hem disiplin puanınızı artırın.",
        skip: "Atla",
        next: "İleri",
        prev: "Geri",
        finish: "Başla!",
        gotIt: "Anladım",
        skipConfirmTitle: "Emin misiniz?",
        skipConfirmMessage: "Tutorialı atlıyorsanız, dilediğiniz zaman ayarlardan yeniden başlatabilirsiniz. Devam etmek istiyor musunuz?",
        skipConfirmYes: "Evet, Atla",
        skipConfirmNo: "Geri Dön"
      },
      chatbot: {
        title: "Nori - Yapay Zeka Koçunuz",
        placeholder: "Sorunuzu yazın...",
        send: "Gönder",
        thinking: "Düşünüyor...",
        noMessages: "Henüz mesaj yok. Bir soru sorun!",
        askBoul: "Nori'ye soru sor",
        greeting: "Merhaba! 👋 Canlı BIST, varantlar, fonlar, portföy ve uygunluk testi hakkında yardımcı olmak için buradayım.",
        newUserGreeting: "Hoş geldin! 🎉 Ben Nori. Portfy'yi tanımana, canlı piyasaları takip etmene ve yatırım yolculuğunu yönetmene yardımcı olacağım.",
        returningUserGreeting: "Tekrar hoş geldin! 👋 Bugün canlı piyasalar, portföyün veya uygunluk testin hakkında konuşabiliriz.",
        error: "Bağlantı hatası. Lütfen tekrar deneyin."
      },
      dashboard: {
        portfolio: "Portföy",
        balance: "Bakiye",
        totalValue: "Toplam Değer",
        profitLoss: "Kar/Zarar",
        performance: "Performans",
        holdings: "Varlıklar",
        trades: "İşlemler"
      }
    }
  },
  en: {
    translation: {
      common: {
        language: "Language",
        turkish: "Türkçe",
        english: "English",
        logout: "Logout",
        loading: "Loading...",
        error: "Error",
        success: "Success",
        cancel: "Cancel",
        confirm: "Confirm",
        close: "Close"
      },
      auth: {
        login: "Sign In",
        loginWithGoogle: "Sign In with Google",
        loginWithEmail: "Sign In with Email",
        logout: "Logout",
        email: "Email Address",
        password: "Password",
        passwordConfirm: "Confirm Password",
        signup: "Sign Up",
        forgotPassword: "Forgot Password?",
        rememberMe: "Remember Me",
        noAccount: "Don't have an account?",
        haveAccount: "Already have an account?",
        welcomeBack: "Welcome Back!",
        createAccount: "Create Account"
      },
      tutorial: {
        welcome: "Welcome!",
        step1Title: "🎯 Welcome to Portfy",
        step1Desc: "Portfy brings live BIST stocks, NASDAQ, warrants, funds, crypto and commodities into one investment-focused platform.",
        step1Tip: "💡 Tip: Start by reviewing the live market summary on the dashboard.",
        step2Title: "📈 Explore Live Markets",
        step2Desc: "On the markets screen you can filter, sort and compare the fastest-moving assets. Warrants and major stocks are tracked separately.",
        step2Tip: "💡 Tip: Review both the top gainers and the highest-volume names.",
        step3Title: "🧾 Complete the Suitability Test",
        step3Desc: "The suitability test helps determine your risk profile and which investment tools are more appropriate for you.",
        step3Tip: "💡 Tip: Answer based on your real investing behavior.",
        step4Title: "📊 Manage Your Portfolio",
        step4Desc: "Track holdings, profit/loss and performance in one place. Use the portfolio screen to improve your allocation strategy.",
        step4Tip: "💡 Tip: Adding stocks from different sectors helps diversify your portfolio.",
        step5Title: "🤖 AI Coach and Academy",
        step5Desc: "Your AI coach reviews trading behavior, while the academy teaches both basic and advanced investing topics.",
        step5Tip: "💡 Tip: Return often to improve both your knowledge and discipline score.",
        skip: "Skip",
        next: "Next",
        prev: "Previous",
        finish: "Get Started!",
        gotIt: "Got It",
        skipConfirmTitle: "Are you sure?",
        skipConfirmMessage: "You can restart the tutorial anytime from settings if you skip now. Do you want to continue?",
        skipConfirmYes: "Yes, Skip",
        skipConfirmNo: "Go Back"
      },
      chatbot: {
        title: "Nori - Your AI Coach",
        placeholder: "Ask your question...",
        send: "Send",
        thinking: "Thinking...",
        noMessages: "No messages yet. Ask a question!",
        askBoul: "Ask Nori",
        greeting: "Hello! 👋 I'm here to help with live BIST, warrants, portfolios and the suitability test.",
        newUserGreeting: "Welcome! 🎉 I'm Nori. I'll help you learn Portfy, follow live markets and manage your investing journey.",
        returningUserGreeting: "Welcome back! 👋 Today we can talk about live markets, your portfolio or your suitability profile.",
        error: "Connection error. Please try again."
      },
      dashboard: {
        portfolio: "Portfolio",
        balance: "Balance",
        totalValue: "Total Value",
        profitLoss: "Profit/Loss",
        performance: "Performance",
        holdings: "Holdings",
        trades: "Trades"
      }
    }
  }
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'tr',
    lng: localStorage.getItem('language') || 'tr',
    ns: ['translation'],
    defaultNS: 'translation',
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
