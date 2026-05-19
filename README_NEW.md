# BISTMind AI

BISTMind AI, BIST yatırımcıları için davranışsal finans koçu içeren AI destekli sanal trading platformudur.

## 🚀 Profesyonel Koç Sistemi

Şu anda tam **profesyonel davranışsal finans koç motoru** ile donatılmış:

### ✨ Özellikler
- **İleri Davranışsal Metrikleri**: Risk, disiplin, çeşitlendirme, sabır skorları
- **Gemini AI Entegrasyonu**: Yapay zekalı kişiselleştirilmiş koçluk
- **SPK Uyumlu**: Yatırım tavsiyesi VERMEZ, sadece eğitim sunar
- **İnteraktif Sohbet**: Doğal dil sohbeti kapsamlı error handling ile
- **Structured Logging**: JSON formatında production-ready logging
- **Fallback Mekanizmaları**: Gemini kapalıyken kural tabanlı sistem devam eder

## 📁 Yapı

- `frontend/` - React + Tailwind + Recharts ile dashboard
- `backend/` - FastAPI ile professional API
  - `app/services/coach_engine.py` - 🆕 Profesyonel koç motoru
  - `app/services/gemini.py` - Gemini AI entegrasyonu
  - `app/services/logging_service.py` - 🆕 Structured logging

## 🔧 Kurulum

### 1. Backend ayarları

```bash
cd backend
cp .env.example .env
```

### 2. Frontend ayarları

```bash
cd ../frontend
cp .env.example .env
```

### 3. Paketleri kurun

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate  # Windows
pip install -r requirements.txt

cd ../frontend
npm install
```

## 🚀 Çalıştırma

### Backend
```bash
cd backend
.venv\Scripts\activate
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm run dev
```

### Her İkisini Birden (Windows)
```bash
START-ALL.bat
```

## 🧪 Test Etme

1. `http://localhost:8000/health` - Sağlık kontrolü
2. `http://localhost:8000/api/system` - Gemini ve Firebase durumu
3. Frontend dashboard yüklendiğini doğrulayın
4. Quick Trade formundan işlem gönderin
5. **Koç sohbeti test edin**: `/api/ai-coach/chat` endpoint'i

## 🎯 Koç Sistemi Test

```bash
curl -X POST http://localhost:8000/api/ai-coach/chat \
  -H "Content-Type: application/json" \
  -H "X-Session-Id: test-user" \
  -d '{
    "message": "Risk yönetimi hakkında tavsiye ver",
    "history": []
  }'
```

## 📖 Detaylı Dokümantasyon

→ [`COACH_SYSTEM_DOCS.md`](./COACH_SYSTEM_DOCS.md) - Koç sistemi tam belgelendirmesi

## ⚖️ Sorumlu Kullanım

**Bu platform yatırım tavsiyesi VERİLMEZ.** Amaç:
- 📚 Yatırım eğitimi
- 🧠 Davranışsal farkındalık
- 🎮 Sanal trading simülasyonu

**Gerçek yatırım kararları kendi sorumluluğunuzda alınmalıdır.**

---

**Version**: 2.0.0 (Professional Coach Engine)
**Status**: Production Ready ✅
