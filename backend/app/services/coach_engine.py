"""
BISTMind AI - Profesyonel Davranışsal Finans Koç Motoru
========================================================
Bu modül, kullanıcının yatırım davranışını analiz eden ve eğitimsel 
tavsiyeler sunan AI-destekli koç sisteminin temelini oluşturur.

Özellikler:
- Gemini AI integrasyonu (fallback modu)
- SPK mevzuatı uyumlu uyarılar
- Davranışsal finans prensipleri
- Comprehensive error handling
"""

from __future__ import annotations

import json
import logging
import re
from itertools import count
from typing import Any, TypeAlias
from functools import lru_cache

from ..settings import settings

# Logging yapılandırması
logger = logging.getLogger('coach')

# Type aliases
CoachContext: TypeAlias = dict[str, Any]
CoachReport: TypeAlias = dict[str, Any]
AIAnalysis: TypeAlias = dict[str, Any]


# ============================================================================
# Profesyonel Davranışsal Finans Metrikleri
# ============================================================================

class BehaviorMetrics:
    """Davranışsal finans metriklerini hesaplar ve sınıflandırır."""

    @staticmethod
    def calculate_risk_appetite(context: CoachContext) -> int:
        """
        Risk iştahı hesaplaması (0-100).
        
        Faktörler:
        - Işlem sıklığı (day trading eğilimi)
        - Pozisyon boyutu (riski ne kadar aldığı)
        - Kaldıraç kullanımı
        - Yoğunlaşma (tek hissede çok para)
        """
        try:
            trades = context.get('trades', [])
            portfolio_value = float(context.get('portfolioValue', 1))
            cash = float(context.get('cash', 0))
            holdings = context.get('holdings', [])

            # Trade frequency score
            frequency_score = min(50, len(trades) * 2)  # Max 50
            
            # Position concentration score
            concentration_score = 0
            if holdings and portfolio_value > 0:
                max_position = max((h.get('value', 0) for h in holdings), default=0)
                concentration_ratio = (max_position / portfolio_value) * 100
                if concentration_ratio > 50:
                    concentration_score = 40
                elif concentration_ratio > 30:
                    concentration_score = 30
                elif concentration_ratio > 20:
                    concentration_score = 20
            
            # Leverage score
            leverage_score = 0
            for h in holdings:
                leverage = float(h.get('leverage', 1.0))
                if leverage > 3:
                    leverage_score = min(30, leverage_score + 15)

            # Cash utilization (aggressiveness)
            cash_ratio = (cash / (portfolio_value + 0.01)) * 100
            if cash_ratio < 10:
                utilization_score = 30
            elif cash_ratio < 30:
                utilization_score = 20
            elif cash_ratio < 50:
                utilization_score = 10
            else:
                utilization_score = 0

            risk_score = min(100, frequency_score + concentration_score + leverage_score + utilization_score)
            return int(risk_score)
        except Exception as e:
            logger.error(f"Risk appetite calculation error: {e}")
            return 50

    @staticmethod
    def calculate_discipline_score(context: CoachContext) -> int:
        """
        Disiplin skoru (0-100).
        
        Faktörler:
        - Işlem planı uyumluluğu
        - Ortalama işlem büyüklüğü tutarlılığı
        - Zarar durdurma kullanımı
        """
        try:
            trades = context.get('trades', [])
            if not trades:
                return 60

            # Trade consistency
            quantities = [t.get('quantity', 0) for t in trades]
            if quantities:
                avg_qty = sum(quantities) / len(quantities)
                # Standart sapma ne kadar düşükse, o kadar disiplinli
                variance = sum((q - avg_qty) ** 2 for q in quantities) / len(quantities)
                consistency_score = max(0, 100 - int(variance / (avg_qty + 0.01) * 20))
            else:
                consistency_score = 50

            # Planned vs emotional trades
            planned_trades = [t for t in trades if t.get('emotion_tag', '').startswith('AI:')]
            planned_ratio = (len(planned_trades) / len(trades) * 100) if trades else 0
            plan_score = int(min(40, planned_ratio / 2.5))

            discipline_score = consistency_score // 2 + plan_score
            return int(min(100, discipline_score))
        except Exception as e:
            logger.error(f"Discipline score calculation error: {e}")
            return 50

    @staticmethod
    def calculate_diversification_score(context: CoachContext) -> int:
        """
        Çeşitlendirme skoru (0-100).
        
        Faktörler:
        - Kaç farklı sembol tutulduğu
        - Varlık sınıfı dağılımı (hisse, kripto, emtia)
        - Sektör çeşitliliği
        """
        try:
            holdings = context.get('holdings', [])
            if not holdings:
                return 40

            # Symbol variety
            symbols = len(holdings)
            symbol_score = min(40, symbols * 10)  # Max 40 for 4+ symbols

            # Asset class variety
            asset_classes = set(h.get('asset_class', 'equity') for h in holdings)
            asset_score = min(30, len(asset_classes) * 10)

            # Sector concentration
            sectors = [h.get('sector', 'Unknown') for h in holdings]
            if sectors:
                sector_ratio = max(sectors, key=sectors.count)
                max_sector_pct = (sectors.count(sector_ratio) / len(sectors)) * 100
                sector_score = max(0, 30 - (max_sector_pct - 20) * 0.5)
            else:
                sector_score = 0

            diversification_score = symbol_score + asset_score + int(sector_score)
            return int(min(100, diversification_score))
        except Exception as e:
            logger.error(f"Diversification score calculation error: {e}")
            return 50

    @staticmethod
    def calculate_patience_score(context: CoachContext) -> int:
        """
        Sabır skoru (0-100).
        
        Faktörler:
        - Pozisyon tutma süresi
        - Hızlı al-sat oranı
        - Ortalama işlem arası zaman
        """
        try:
            trades = context.get('trades', [])
            if len(trades) < 2:
                return 70

            # Quick trade ratio (sold within 1-2 trades)
            quick_trades = sum(1 for i, t in enumerate(trades) if i > 0 and trades[i-1].get('symbol') == t.get('symbol'))
            quick_ratio = (quick_trades / len(trades)) * 100 if trades else 0
            quick_score = max(0, 50 - quick_ratio // 2)

            # Number of trades (higher = less patient)
            trade_count_score = max(30, 80 - len(trades) // 2)

            patience_score = (quick_score + trade_count_score) // 2
            return int(patience_score)
        except Exception as e:
            logger.error(f"Patience score calculation error: {e}")
            return 60


# ============================================================================
# Koç Rapor Oluşturucu
# ============================================================================

def build_professional_coach_report(context: CoachContext, use_ai: bool = False) -> CoachReport:
    """
    Profesyonel koç raporu oluşturur.
    
    """
    try:
        enriched_context = _enrich_coach_context(context)
        rule_based = _build_rule_based_report(enriched_context)
        ai_report = _get_ai_coach_insight(enriched_context) if use_ai and settings.gemini_api_key else None

        if ai_report:
            return {
                'summary': ai_report.get('summary') or rule_based['summary'],
                'warnings': _merge_warnings(ai_report.get('warnings', []), rule_based['warnings']),
                'focus': ai_report.get('focus') or rule_based['focus'],
                'aiEnabled': True,
                'metrics': enriched_context.get('metrics', {}),
            }
        
        return {
            'summary': rule_based['summary'],
            'warnings': rule_based['warnings'],
            'focus': rule_based['focus'],
            'aiEnabled': False,
            'metrics': enriched_context.get('metrics', {}),
        }
    except Exception as e:
        logger.error(f"Coach report generation failed: {e}")
        return _build_rule_based_report(context)


def _enrich_coach_context(context: CoachContext) -> CoachContext:
    """Bağlamı davranışsal metriklerle zenginleştirir."""
    try:
        metrics = {
            'riskScore': BehaviorMetrics.calculate_risk_appetite(context),
            'disciplineScore': BehaviorMetrics.calculate_discipline_score(context),
            'diversificationScore': BehaviorMetrics.calculate_diversification_score(context),
            'patienceScore': BehaviorMetrics.calculate_patience_score(context),
        }
        return {**context, 'metrics': metrics}
    except Exception as e:
        logger.error(f"Context enrichment error: {e}")
        return context


def _get_ai_coach_insight(context: CoachContext) -> CoachReport | None:
    """Gemini API'den koç içgörüsü alır."""
    for model_name in _candidate_gemini_models():
        try:
            import google.generativeai as genai

            genai.configure(api_key=settings.gemini_api_key)
            model = genai.GenerativeModel(model_name)

            prompt = _build_coach_prompt(context)
            response = model.generate_content(prompt)
            text = getattr(response, 'text', '') or ''

            parsed = _parse_json_response(text)
            if parsed:
                return {
                    'summary': str(parsed.get('summary', '')).strip(),
                    'warnings': _sanitize_warnings(parsed.get('warnings', [])),
                    'focus': str(parsed.get('focus', '')).strip(),
                }
            logger.warning(f"Gemini AI coach returned invalid JSON with model {model_name}")
        except Exception as e:
            logger.warning(f"Gemini AI coach call failed with model {model_name}: {e}")
    
    return None


def _build_coach_prompt(context: CoachContext) -> str:
    """Koç AI prompt'u oluşturur."""
    metrics = context.get('metrics', {})
    
    return f"""
Sen BISTMind AI'ın profesyonel davranışsal finans koçusun.
Kullanıcının portföy, işlem davranışı ve davranışsal metriklerini analiz ederek eğitimsel içgörüler sunuyorsun.

KURAL: YATIRIM TAVSİYESİ VERME! Asla "al", "sat" veya kesin yön önerme.
SPK mevzuatına uyumlu ol.

Kullanıcı Profili:
- Risk Skoru: {metrics.get('riskScore', 50)}/100. Bunu açıklarken işlem sıklığı, pozisyon yoğunluğu, nakit tamponu ve piyasa maruziyetini referans al.
- Disiplin Skoru: {metrics.get('disciplineScore', 50)}/100. Bunu açıklarken planlı giriş, duygusal tepki, kontrol listesi ve işlem öncesi bekleme alışkanlığını referans al.
- Çeşitlendirme: {metrics.get('diversificationScore', 50)}/100. Bunu açıklarken sektör dağılımı, varlık sınıfı dengesi ve tek varlığa bağımlılığı referans al.
- Sabır: {metrics.get('patienceScore', 50)}/100. Bunu açıklarken kısa vadeli işlem eğilimi, elde tutma süresi ve erken kapatma davranışını referans al.

Portföy:
- Değer: {context.get('portfolioValue', 0):.0f} ₺
- Nakit: {context.get('cash', 0):.0f} ₺
- Pozisyon Sayısı: {len(context.get('holdings', []))}
- İşlem Sayısı: {len(context.get('trades', []))}

En büyük pozisyonlar:
{_format_top_holdings(context.get('holdings', []))}

ÇIKTI FORMAT (SADECE JSON):
{{
    "summary": "Kullanıcının mevcut durumunu 2-3 cümlede açıkla. Risk skorunun neden böyle olduğunu, disiplin/sabır/denge ile ilişkisini sade ve profesyonel Türkçe ile belirt.",
    "warnings": [
        "Risk iştahı yüksekse: pozisyon boyutu ve toplam maruziyet kontrollü tutulmalı",
        "Çeşitlendirme zayıfsa: sektör ve varlık sınıfı dağılımı artırılmalı",
        "Disiplin düşüyorsa: işlem öncesi bekleme ve kontrol listesi eklenmeli",
        "Sabır düşükse: kısa vadeli tepki yerine planlı bekleme alışkanlığı güçlendirilmeli"
    ],
    "focus": "Bugün üzerinde çalışılacak tek davranış veya strateji (kısa, net ve anlaşılır)"
}}
""".strip()


def _format_top_holdings(holdings: list[dict]) -> str:
    """En büyük pozisyonları formatlar."""
    if not holdings:
        return "Hiçbir pozisyon yok."
    
    top_3 = sorted(holdings, key=lambda h: h.get('value', 0), reverse=True)[:3]
    lines = []
    for h in top_3:
        lines.append(
            f"- {h.get('symbol')}: {h.get('quantity')} adet, "
            f"Değer: {h.get('value', 0):.0f}₺, "
            f"P&L: {h.get('pnl', 0):.0f}₺"
        )
    return "\n".join(lines)


def _build_rule_based_report(context: CoachContext) -> CoachReport:
    """Kural tabanlı koç raporu (fallback)."""
    metrics = context.get('metrics', {})
    risk = metrics.get('riskScore', 50)
    discipline = metrics.get('disciplineScore', 50)
    diversification = metrics.get('diversificationScore', 50)
    portfolio_value = context.get('portfolioValue', 0)
    cash_ratio = context.get('cash', 0) / (portfolio_value + 0.01) * 100 if portfolio_value else 0

    warnings = []
    
    if risk >= 75:
        warnings.append('Risk iştahın yüksek; pozisyon boyutlarını ve toplam maruziyeti kontrollü tutmalısın.')
    elif risk <= 30:
        warnings.append('Çok muhafazakar profil; portföy büyümesi için uygun riskli varlıklara daha fazla maruz kal.')
    
    if discipline < 50:
        warnings.append('Disiplin skoru düşük; işlem öncesi kısa bekleme ve kontrol listesi ekle.')
    
    if diversification < 40:
        warnings.append('Çeşitlendirme yetersiz; sektör ve varlık sınıfı dağılımını artır.')
    
    if cash_ratio < 5:
        warnings.append('Nakit pozisyonu çok düşük; fırsat için rezerv ayır.')
    elif cash_ratio > 70:
        warnings.append('Nakit fazla; uygun pozisyonlara dağıtmayı düşün.')
    
    if not context.get('holdings'):
        warnings.append('Henüz pozisyon yok; plan yap, ardından yavaş başla.')

    profile = _determine_profile(risk, discipline)
    
    summary = (
        f"Profilin '{profile}' karakteri taşıyor. Risk skoru {risk}/100; bu puan işlem sıklığı, pozisyon yoğunluğu ve nakit tamponunun birlikte okunan özetidir. "
        f"Disiplin {discipline}/100; planlı hareket ve duygusal kontrol tarafın bu seviyede görünüyor. "
        f"Portföy değeri {portfolio_value:.0f}₺, nakit oranı %{cash_ratio:.0f}."
    )
    
    focus = _determine_focus(risk, discipline, diversification)
    
    return {
        'summary': summary,
        'warnings': warnings or ['Davranış örüntüsü şu an dengeli görünüyor.'],
        'focus': focus,
    }


def _determine_profile(risk: int, discipline: int) -> str:
    """Kullanıcı profilini belirler."""
    if risk >= 70 and discipline >= 70:
        return "Agresif Profesyonel"
    elif risk >= 70:
        return "Agresif Amatör (risky)"
    elif discipline >= 70:
        return "Muhafazakar Profesyonel"
    elif risk < 40 and discipline < 40:
        return "Pasif Yatırımcı"
    else:
        return "Dengeli Yatırımcı"


def _determine_focus(risk: int, discipline: int, diversification: int) -> str:
    """Günlük odak alanını belirler."""
    if discipline < 50:
        return "Disiplinli işlem: karar vermeden 5 dakika bekle"
    elif risk > 75:
        return "Risk yönetimi: pozisyon boyutlarını kontrol et"
    elif diversification < 50:
        return "Çeşitlendirme: yeni sektörler/varlık sınıflarını incele"
    else:
        return "Strateji gözden geçir: ilerleme sabit mi?"


def _merge_warnings(ai_warnings: list[str], rule_warnings: list[str]) -> list[str]:
    """AI ve kural tabanlı uyarıları birleştirir (duplike olmadan)."""
    seen = set()
    merged = []
    
    for w in ai_warnings + rule_warnings:
        if isinstance(w, str) and w.strip() and w not in seen:
            seen.add(w)
            merged.append(w)
    
    return merged[:5]  # Max 5 warning


def _sanitize_warnings(warnings: Any) -> list[str]:
    """Uyarıları temizler ve standartlaştırır."""
    if not isinstance(warnings, list):
        return []
    
    result = []
    for w in warnings:
        if isinstance(w, str) and len(w) > 10:
            result.append(w.strip())
    
    return result


def _parse_json_response(text: str) -> dict[str, Any] | None:
    """JSON yanıt ayrıştırır."""
    try:
        cleaned = text.strip()
        if cleaned.startswith('```'):
            cleaned = re.sub(r'^```(?:json)?\s*', '', cleaned)
            cleaned = re.sub(r'\s*```$', '', cleaned)
        
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except Exception as e:
        logger.debug(f"JSON parse error: {e}")
        
        # Regex fallback
        match = re.search(r'\{.*\}', text, re.DOTALL)
        if match:
            try:
                return json.loads(match.group(0))
            except Exception:
                pass
    
    return None


# ============================================================================
# SPK Compliance & Disclaimers
# ============================================================================

SPK_DISCLAIMERS = {
    'general': (
        'Bu platform, Sermaye Piyasası Kanunu (SPK) uyarınca yatırım tavsiyesi VERMEZ. '
        'Sunulan tüm içerik eğitim ve davranışsal farkındalık amaçlıdır. '
        'Gerçek yatırım kararları kendi sorumluluğunuzda alınmalıdır.'
    ),
    'risk_warning': (
        'Borsa yatırımı risk taşır. Harcayabileceğiniz miktardan fazla yatırım yapmayınız. '
        'Geçmiş performans, gelecek sonuçları garanti etmez.'
    ),
    'crypto_risk': (
        'Kripto varlıklar yüksek volatiliteye ve likidite riskine sahiptir. '
        'Belirlenmiş riskleri anlayarak işlem yapınız.'
    ),
    'leverage_risk': (
        'Kaldıraçlı işlemler büyütülmüş kar ve zarar potansiyelidir. '
        'Marjin çağrısı ve likidite riskine maruz kalabilirsiniz.'
    ),
}


def get_appropriate_disclaimer(context: CoachContext) -> str:
    """Bağlama uygun sorumluluk reddi beyanı döner."""
    disclaimers = [SPK_DISCLAIMERS['general']]
    
    holdings = context.get('holdings', [])
    has_crypto = any(h.get('asset_class') == 'crypto' for h in holdings)
    has_leverage = any(float(h.get('leverage', 1.0)) > 1.0 for h in holdings)
    
    if has_crypto:
        disclaimers.append(SPK_DISCLAIMERS['crypto_risk'])
    if has_leverage:
        disclaimers.append(SPK_DISCLAIMERS['leverage_risk'])
    
    disclaimers.append(SPK_DISCLAIMERS['risk_warning'])
    
    return '\n\n'.join(disclaimers)


# ============================================================================
# Interaktif Sohbet (Enhanced)
# ============================================================================

def chat_with_coach(context: CoachContext, message: str, history: list[dict[str, str]], use_ai: bool = False) -> dict[str, Any]:
    """
    Ana koç sohbet fonksiyonu.
    Eğitimsel, davranışsal finans odaklı, SPK uyumlu.
    """
    try:
        message_clean = message.strip()
        if not message_clean:
            return {'reply': "Lütfen bir soru veya konu yazınız.", 'aiEnabled': False, 'mode': 'rules'}
        
        category = _classify_message(message_clean)
        
        if use_ai and settings.gemini_api_key:
            reply, ai_used = _get_ai_chat_response(context, message_clean, history, category)
        else:
            reply = _get_rule_based_response(context, message_clean, category)
            ai_used = False
        
        return {'reply': reply.strip(), 'aiEnabled': ai_used, 'mode': 'ai' if ai_used else 'rules'}
    except Exception as e:
        logger.error(f"Chat error: {e}")
        return {'reply': "Üzgünüm, şu an cevap veremiyorum. Lütfen daha sonra tekrar deneyin.", 'aiEnabled': False, 'mode': 'rules'}


def _classify_message(message: str) -> str:
    """Mesajı sınıflandırır."""
    lower = message.lower()
    
    if any(w in lower for w in ['risk', 'güvenlik', 'zarar', 'koruma']):
        return 'risk_management'
    elif any(w in lower for w in ['çeşit', 'portföy', 'dağıt', 'sektör']):
        return 'diversification'
    elif any(w in lower for w in ['al', 'sat', 'al mısın', 'satmalı mıyım']):
        return 'trading_advice'  # Will be rejected
    elif any(w in lower for w in ['disiplin', 'işlem', 'davranış', 'kural']):
        return 'behavior'
    else:
        return 'general'


def _get_ai_chat_response(context: CoachContext, message: str, history: list[dict[str, str]], category: str) -> tuple[str, bool]:
    """Gemini'den sohbet yanıtı alır. (yanıt, ai_kullanıldı_mı) döndürür.
    
    Farkli kotalardan kalan haklari kullanmak icin birden fazla model dener.
    """
    models_to_try = _candidate_gemini_models()

    for model_name in models_to_try:
        try:
            import google.generativeai as genai

            genai.configure(api_key=settings.gemini_api_key)
            model = genai.GenerativeModel(model_name)

            prompt = _build_chat_prompt(context, message, history, category)
            response = model.generate_content(prompt)
            text = getattr(response, 'text', '') or ''

            if text.strip():
                return text.strip(), True
        except Exception as e:
            logger.warning(f"Gemini chat failed with model {model_name}: {e}")
            continue

    fallback = _get_rule_based_response(context, message, category)
    return fallback, False


def _candidate_gemini_models() -> list[str]:
    """Return configured model first, then cheap/free-tier friendly fallbacks."""
    candidates = [
        settings.gemini_model,
        'gemini-flash-lite-latest',
        'gemini-2.5-flash-lite',
        'gemini-3.1-flash-lite',
        'gemini-2.0-flash-lite',
        'gemini-2.0-flash',
    ]
    result: list[str] = []
    for model_name in candidates:
        if model_name and model_name not in result:
            result.append(model_name)
    return result


def _build_chat_prompt(context: CoachContext, message: str, history: list[dict[str, str]], category: str) -> str:
    """Sohbet prompt'u oluşturur."""
    return f"""
Sen BorsaArena'nın profesyonel davranışsal finans koçusun.
Kullanıcıyla Türkçe, kısa, net, samimi ama ciddi şekilde konuş.

KRİTİK KURALLAR:
1. ASLA doğrudan yatırım tavsiyesi (AL/SAT) verme. SPK mevzuatına uyumlu ol.
2. Eğer kullanıcı "al mısın", "satmalı mıyım" derse, nazikçe reddet ve davranışsal prensipleri sun.
3. Risk yönetimi, çeşitlendirme, disiplin, yatırım psikolojisi hakkında fikir ver.
4. Kullanıcının portföy verilerini (risk skoru, pozisyonlar vb.) kullanarak kişiselleştirilmiş yorum yap.

Kategori: {category}
Kullanıcının Son Mesajı: "{message}"
Portföy Bağlamı: 
- Değer: {context.get('portfolioValue', 0):.0f}₺
- Nakit: {context.get('cash', 0):.0f}₺
- Risk Skoru: {context.get('metrics', {}).get('riskScore', 50)}/100
- Disiplin Skoru: {context.get('metrics', {}).get('disciplineScore', 50)}/100
- Pozisyon Sayısı: {len(context.get('holdings', []))}

Sohbet Geçmişi (son 4):
{json.dumps(history[-4:] if history else [], ensure_ascii=False)}

NET, SAMİMİ AMA CİDDİ BİR CEVAP VER (1-2 paragraf, max 300 karakter).
""".strip()


_response_counter = count()

def _get_rule_based_response(context: CoachContext, message: str, category: str) -> str:
    """Kural tabanlı sohbet yanıtı (her çağrıda farklı varyasyon)."""
    metrics = context.get('metrics', {})
    risk = metrics.get('riskScore', 50)
    discipline = metrics.get('disciplineScore', 50)
    diversification = metrics.get('diversificationScore', 50)
    portfolio_value = context.get('portfolioValue', 0)
    cash = context.get('cash', 0)
    holdings = context.get('holdings', [])
    holdings_count = len(holdings)
    cash_ratio = (cash / portfolio_value * 100) if portfolio_value > 0 else 0
    pnl = context.get('pnl', 0)
    variant = next(_response_counter) % 3
    
    if category == 'trading_advice':
        if variant == 0:
            return (
                "Doğrudan AL/SAT tavsiyesi veremem ancak portföyünü analiz edebilirim. "
                "Şu anki risk/ödül oranını ve mevcut pozisyonlarının uyumunu değerlendirelim."
            )
        elif variant == 1:
            return (
                "SPK düzenlemeleri gereği yön bazlı tavsiye vermem doğru olmaz. "
                "Bunun yerine şu anki portföy dağılımını ve risk seviyeni konuşabiliriz."
            )
        else:
            return (
                "Hisse bazlı al/sat önerisi sunamam. Portföy çeşitlendirmesi ve "
                "risk yönetimi üzerine konuşabiliriz."
            )
    
    elif category == 'risk_management':
        if risk > 75:
            templates = [
                f"Risk skorun {risk}/100 ile oldukça yüksek. {holdings_count} pozisyonun var "
                f"ve nakit oranın %{cash_ratio:.0f}. Tek bir pozisyona aşırı yüklenmemeye dikkat et.",
                f"Yüksek risk ({risk}/100) görüyorum. {holdings_count} pozisyonda "
                f"%{cash_ratio:.0f} nakit ile çalışıyorsun. Stop-loss kullanmayı düşünebilirsin.",
                f"Risk iştahın {risk}/100 ile agresif seviyede. {holdings_count} varlığa dağılmış "
                f"durumdasın, nakit oranın %{cash_ratio:.0f}. Maruziyetini kontrol etmeyi unutma.",
            ]
            return templates[variant % len(templates)]
        else:
            templates = [
                f"Risk skorun {risk}/100 ile makul seviyede. Mevcut {holdings_count} pozisyonun "
                f"ve %{cash_ratio:.0f} nakit oranın dengeli görünüyor. Zarar durdurma seviyelerini gözden geçirmeyi unutma.",
                f"Risk seviyen {risk}/100 ile kontrollü görünüyor. {holdings_count} pozisyonun "
                f"ve %{cash_ratio:.0f} nakit oranın istikrarlı. Mevcut stratejini koru.",
            ]
            return templates[variant % len(templates)]
    
    elif category == 'diversification':
        if holdings_count < 3:
            templates = [
                f"Sadece {holdings_count} pozisyonun var. Çeşitlendirme puanın {diversification}/100. "
                "Farklı sektörlerden ve varlık sınıflarından ekleme yapmayı düşünebilirsin.",
                f"Az sayıda pozisyon ({holdings_count}) taşıyorsun. "
                "Tek bir sektöre bağımlı kalmamak için dağılımı artırmak iyi olabilir.",
            ]
            return templates[variant % len(templates)]
        else:
            templates = [
                f"{holdings_count} pozisyonun ve {diversification}/100 çeşitlendirme puanın var. "
                "Sektör dağılımına bak; bir sektör %30'un üzerindeyse dengelemek iyi olabilir.",
                f"Çeşitlendirme puanın {diversification}/100. {holdings_count} varlıkla "
                "sektör bazında yoğunlaşma olup olmadığını kontrol edebilirsin.",
            ]
            return templates[variant % len(templates)]
    
    elif category == 'behavior':
        if discipline < 50:
            templates = [
                f"Disiplin skorun {discipline}/100. Plansız işlem sayını azaltmak için "
                "her işlem öncesi kısa bir kontrol listesi uygulamayı dene.",
                f"Disiplin seviyen {discipline}/100 ile düşük tarafta. "
                "Günlük işlem limiti koymak ve duygusal kararları azaltmak faydalı olabilir.",
            ]
            return templates[variant % len(templates)]
        else:
            templates = [
                f"Disiplin skorun {discipline}/100 ile iyi durumda. Planlı ve soğukkanlı "
                "yaklaşımını koruman uzun vadede avantaj sağlayacaktır.",
                f"Disiplin puanın {discipline}/100, başarılı bir görüntü çiziyorsun. "
                "Tutarlılığını korumaya devam et.",
            ]
            return templates[variant % len(templates)]
    
    else:
        templates = [
            f"Portföyün {portfolio_value:.0f}₺ (K/Z: {pnl:+.0f}₺). "
            f"Risk {risk}/100, disiplin {discipline}/100, çeşitlilik {diversification}/100. "
            f"{holdings_count} pozisyon, %{cash_ratio:.0f} nakit. Ne hakkında konuşmak istersin?",
            f"Genel durum: {portfolio_value:.0f}₺ portföy, {cash:.0f}₺ nakit. "
            f"Risk seviyen {risk}/100. {holdings_count} farklı varlığa yayılmış durumdasın. "
            "Sana nasıl yardımcı olabilirim?",
            f"Merhaba! Portföy değerin {portfolio_value:.0f}₺, nakit oranın %{cash_ratio:.0f}. "
            f"Risk {risk}/100, disiplin {discipline}/100. "
            "Konuşmak istediğin bir konu var mı?",
            f"Portföyün {portfolio_value:.0f}₺ seviyesinde. K/Z {pnl:+.0f}₺, "
            f"risk {risk}/100, disiplin {discipline}/100. "
            f"{holdings_count} pozisyona dağılmışsın. Sana nasıl yardımcı olabilirim?",
            f"Anlıyorum. Portföyünde {holdings_count} pozisyon var, "
            f"toplam değer {portfolio_value:.0f}₺, nakit %{cash_ratio:.0f}. "
            "Risk ve disiplin skorların hakkında daha fazla bilgi almak ister misin?",
        ]
        return templates[variant % len(templates)]


# ============================================================================
# Logging & Monitoring
# ============================================================================

def log_coach_interaction(interaction_type: str, context: CoachContext, result: Any) -> None:
    """Koç etkileşimini loglar."""
    try:
        metrics = context.get('metrics', {})
        logger.info(
            f"Coach interaction: type={interaction_type}, "
            f"risk={metrics.get('riskScore', 0)}, "
            f"portfolio_value={context.get('portfolioValue', 0):.2f}"
        )
    except Exception as e:
        logger.error(f"Logging error: {e}")
