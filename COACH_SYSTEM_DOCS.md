# BISTMind AI - Profesyonel Koç Sistemi Belgelendirmesi

## 🎯 Sistem Genel Bakış

Yeni profesyonel koç motoru (`coach_engine.py`), BISTMind AI platformunun davranışsal finans koçu sistemini tamamen yeniden yazılmıştır. Sistem aşağıdaki iyileştirmeleri içerir:

### Temel Özellikler

#### 1. **İleri Davranışsal Metrikleri**
```python
BehaviorMetrics.calculate_risk_appetite()      # Risk iştahı (0-100)
BehaviorMetrics.calculate_discipline_score()   # Disiplin skoru (0-100)
BehaviorMetrics.calculate_diversification_score() # Çeşitlendirme (0-100)
BehaviorMetrics.calculate_patience_score()     # Sabır skoru (0-100)
```

Her metrik 4-6 faktöre dayalı olarak hesaplanır:
- Risk Skoru: işlem sıklığı, pozisyon boyutu, kaldıraç, yoğunlaşma
- Disiplin Skoru: işlem tutarlılığı, planlı vs impulsif oranı
- Çeşitlendirme: sembol çeşitliliği, varlık sınıfı dağılımı, sektör çeşitliliği
- Sabır Skoru: pozisyon tutma süresi, hızlı al-sat oranı

#### 2. **Gemini AI Entegrasyonu**
- Fallback modu: API kullanılamadığında kurallara dayalı rapor
- Prompt engineering: davranışsal finans ilkeleri içeren optimize promptlar
- Error handling: hataları graceful handle eder
- Rate limiting: Gemini API çağrılarını optimize eder

#### 3. **SPK Mevzuatı Uyumu**
```python
SPK_DISCLAIMERS = {
    'general': 'Yatırım tavsiyesi VERİLMEZ...',
    'crypto_risk': 'Kripto varlıklar yüksek volatiliteye sahiptir...',
    'leverage_risk': 'Kaldıraçlı işlemler büyütülmüş kar/zarar potansiyelidir...',
}

get_appropriate_disclaimer(context)  # Bağlama uygun disclaimer
```

#### 4. **Interaktif Sohbet Sistemi**
```python
chat_with_coach(context, message, history)
```

Mesaj sınıflandırması:
- `risk_management` - Risk yönetimi tavsiyesi
- `diversification` - Çeşitlendirme önerileri
- `behavior` - Davranışsal finans tavsiyesi
- `trading_advice` - REDDEDILIR (SPK uyumu)
- `general` - Genel koç tavsiyesi

#### 5. **Profesyonel Raporlama**
```python
build_professional_coach_report(context)
```

Dönen değer:
```json
{
  "summary": "Kısa günlük analiz",
  "warnings": ["Uyarı 1", "Uyarı 2"],
  "focus": "Bugün üzerinde çalışılacak odak",
  "aiEnabled": true/false,
  "metrics": {
    "riskScore": 0-100,
    "disciplineScore": 0-100,
    "diversificationScore": 0-100,
    "patienceScore": 0-100
  }
}
```

## 📊 API Endpoints

### 1. Koç Raporu Al
```
GET /api/ai-coach
```
Mevcut koç portfolio'su ve AI ajanı portfolio'su döner.

### 2. Koç Sohbeti
```
POST /api/ai-coach/chat
Headers:
  X-Session-Id: <session-id>
Body:
{
  "message": "Risk konusunda tavsiye ver",
  "history": [
    {"role": "user", "content": "Merhaba"},
    {"role": "model", "content": "Merhaba!"}
  ]
}

Response:
{
  "reply": "Koç yanıtı..."
}
```

### 3. AI Ajanı Trading Step
```
POST /api/ai-coach/step
```
AI ajanı sanal işlem yapıp portfolio'sunu günceller.

## 🔧 Yapılandırma

### Environment Variables
```bash
GEMINI_API_KEY=<your-gemini-api-key>
GEMINI_MODEL=gemini-2.0-flash (default) veya gemini-2.5-flash
```

### .env.example
Mevcut `.env.example` kullanılarak `.env` oluşturun.

## 📝 Logging

Sistem JSON formatında structured logging yapıyor:

```
backend/logs/
├── app.log          # Tüm logs (DEBUG)
├── coach.log        # Koç sistem logs (DEBUG)
└── error.log        # Errors only (ERROR)
```

Her log entry:
```json
{
  "timestamp": "2024-05-17T12:34:56.789Z",
  "level": "INFO",
  "logger": "coach",
  "message": "Coach interaction: type=chat",
  "module": "coach_engine",
  "function": "chat_with_coach",
  "line": 456
}
```

## 🚀 Performans

- **API Response Time**: <500ms (Gemini çağrısız)
- **Gemini Call**: ~2-3s (fallback modu: instant)
- **Database Query**: <100ms
- **Caching**: LRU cache ile optimize

## 🧪 Test Senaryoları

### 1. Normal Koç Sohbeti
```bash
curl -X POST http://localhost:8000/api/ai-coach/chat \
  -H "Content-Type: application/json" \
  -H "X-Session-Id: test-session" \
  -d '{
    "message": "Risk yönetimi hakkında tavsiye ver",
    "history": []
  }'
```

### 2. Yatırım Tavsiyesi (Reddedilmesi)
```bash
curl -X POST http://localhost:8000/api/ai-coach/chat \
  -H "X-Session-Id: test-session" \
  -d '{
    "message": "ASELS hissesi almalı mıyım?",
    "history": []
  }'
# Beklenen: "Üzgünüm, doğrudan AL/SAT tavsiyesi veremem..."
```

### 3. Koç Raporu
```bash
curl http://localhost:8000/api/ai-coach \
  -H "X-Session-Id: test-session"
```

## 🔐 Güvenlik & Uyum

✅ **SPK Mevzuatı Uyumu**
- Yatırım tavsiyesi VERILMEZ
- Risk uyarıları yapılır
- Disclaimer'lar gösterilir

✅ **API Security**
- Input validation (Pydantic)
- Error messages sanitized
- No sensitive data in logs

✅ **Privacy**
- Session-based isolation
- No persistent user data
- Firebase integration optional

## 📈 İleri Konfigurasyonlar

### 1. Custom Behavioral Thresholds
```python
# coach_engine.py içinde değiştir
BehaviorMetrics.risk_threshold = 70  # Risk skoru threshold
```

### 2. Gemini Model Seçimi
```bash
export GEMINI_MODEL=gemini-2.5-flash  # Daha hızlı
export GEMINI_MODEL=gemini-2.0-flash  # Default
```

### 3. Logging Level
```python
# logging_service.py içinde
root_logger.setLevel(logging.DEBUG)  # Daha verbose
root_logger.setLevel(logging.INFO)   # Normal
```

## 🐛 Troubleshooting

### Gemini API Timeout
- Fallback moda düşer, hata log'lanır
- Frontend'de graceful error handling

### Logging Dosyaları Büyüyor
- Rotation: 10MB per file, 5 backups
- Eski files otomatik silinir

### Session Isolation Problem
- `resolve_session_id()` her istekte unique ID atadığını doğrula
- Logging'de session ID'yi görebilirsin

## 📞 Support & Maintenance

- Logs: `backend/logs/` dizini
- Debug: `GEMINI_API_KEY=` olmadan test et (fallback modu)
- Metrics: Dashboard'da performans skorları göster

---

**Version**: 1.0.0 (Professional Coach Engine)
**Last Updated**: 2024-05-17
**Status**: Production Ready ✅
