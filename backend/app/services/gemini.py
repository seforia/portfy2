from __future__ import annotations

import json
import logging
import re
from typing import Any

from ..settings import settings

logger = logging.getLogger(__name__)


def get_gemini_status() -> dict[str, Any]:
    return {
        'enabled': bool(settings.gemini_api_key),
        'model': settings.gemini_model,
    }


def build_ai_coach_report(context: dict[str, Any]) -> dict[str, Any]:
    fallback = _fallback_report(context)

    if not settings.gemini_api_key:
        return fallback

    try:
        import google.generativeai as genai

        genai.configure(api_key=settings.gemini_api_key)
        model = genai.GenerativeModel(settings.gemini_model)
        prompt = _build_prompt(context)
        response = model.generate_content(prompt)
        text = getattr(response, 'text', '') or ''
        parsed = _extract_json(text)
        if parsed:
            return {
                'summary': str(parsed.get('summary') or fallback['summary']),
                'warnings': _normalize_warnings(parsed.get('warnings')) or fallback['warnings'],
                'focus': str(parsed.get('focus') or fallback['focus']),
            }
    except Exception as e:
        logger.error(f"Gemini coach report hatası: {e}", exc_info=True)

    return fallback


def build_ai_agent_trading_plan(context: dict[str, Any]) -> dict[str, Any]:
    """Eğitim/simülasyon: Sadece kural tabanlı sanal işlem önerileri (Gemini devre dışı)."""
    fallback = _fallback_agent_plan(context)
    fallback['source'] = 'rules'
    return fallback


def _build_agent_prompt(context: dict[str, Any]) -> str:
    return f"""
Sen BorsaArena içinde çalışan eğitim amaçlı sanal bir "AI yatırım ajanı"sın. Makro bir fon yöneticisi gibi davranırsın.
Gerçek dünyada yatırım tavsiyesi verme; kullanıcıya kişisel öneri sunma.
Sadece simülasyon için JSON üret: kısa analiz + en fazla 3 adet işlem önerisi.
İşlemler BIST, NASDAQ, Kripto veya Emtia piyasalarından olabilir. Yalnızca bağlamdaki "allowedSymbols" listesinden sembol seçebilirsin.
Miktar (quantity) her işlem için uygun bir tam sayı olsun.
Nakit yetersizse veya pozisyon yoksa satış önerme; bunun yerine HOLD veya nakitte bekle.
Her işlem için kararının ardındaki mantığı "reasoning" alanında detaylıca açıkla.

Şema:
{{
  "analysis": "Türkçe, 2-4 cümle: küresel piyasa ve portföy durumuna dair eğitimsel özet",
  "actions": [
    {{"symbol": "THYAO", "side": "BUY", "quantity": 5, "note": "kısa gerekçe", "reasoning": "Uzun detaylı gerekçe (neden alındı/satıldı, piyasa/sektör uyumu vb.)"}}
  ]
}}

actions boş array olabilir (bekleme). side sadece BUY veya SELL.

Bağlam:
{json.dumps(context, ensure_ascii=False, indent=2)}
""".strip()


def _normalize_agent_plan(parsed: dict[str, Any], fallback: dict[str, Any]) -> dict[str, Any]:
    analysis = str(parsed.get('analysis') or fallback['analysis']).strip()
    raw_actions = parsed.get('actions')
    actions: list[dict[str, Any]] = []
    if isinstance(raw_actions, list):
        for item in raw_actions[:3]:
            if not isinstance(item, dict):
                continue
            sym = str(item.get('symbol', '')).upper().strip()
            side = str(item.get('side', '')).upper().strip()
            if side not in ('BUY', 'SELL'):
                continue
            try:
                qty = int(item.get('quantity', 0))
            except (TypeError, ValueError):
                continue
            qty = max(1, min(1000000, qty))
            note = str(item.get('note', '')).strip()
            reasoning = str(item.get('reasoning', '')).strip()
            actions.append({'symbol': sym, 'side': side, 'quantity': qty, 'note': note, 'reasoning': reasoning})
    if not actions and not analysis:
        return fallback
    out = {'analysis': analysis or fallback['analysis'], 'actions': actions}
    out['source'] = fallback.get('source', 'rules')
    return out


def _fallback_agent_plan(context: dict[str, Any]) -> dict[str, Any]:
    allowed = list(context.get('allowedSymbols') or [])
    market_rows = context.get('market') or []
    holdings = context.get('holdings') or {}
    cash = float(context.get('cash') or 0)

    def price_for(sym: str) -> float:
        for row in market_rows:
            if isinstance(row, dict) and str(row.get('symbol', '')).upper() == sym:
                try:
                    return float(row.get('price') or 0)
                except (TypeError, ValueError):
                    return 0.0
        return 0.0

    actions: list[dict[str, Any]] = []
    analysis_parts: list[str] = []

    ranked: list[tuple[str, float]] = []
    for row in market_rows:
        if not isinstance(row, dict):
            continue
        sym = str(row.get('symbol', '')).upper()
        if sym not in allowed:
            continue
        try:
            ch = float(row.get('changePct') or 0)
        except (TypeError, ValueError):
            ch = 0.0
        ranked.append((sym, ch))
    ranked.sort(key=lambda x: x[1], reverse=True)

    if ranked:
        top_sym, top_ch = ranked[0]
        px = price_for(top_sym)
        if px > 0 and cash >= px * 2:
            qty = min(12, max(2, int(cash * 0.02 / px)))
            actions.append({'symbol': top_sym, 'side': 'BUY', 'quantity': qty, 'note': 'Kural tabanlı: güçlü gün içi momentum'})
            analysis_parts.append(f'{top_sym} için simülasyonda hafif alım denemesi (günlük değişim %{top_ch:.2f}).')
        weak = sorted(ranked, key=lambda x: x[1])[:1]
        for sym, ch in weak:
            pos = holdings.get(sym) if isinstance(holdings, dict) else None
            qty = int(pos.get('quantity', 0)) if isinstance(pos, dict) else 0
            if qty >= 3 and ch < -0.5:
                sell_qty = max(1, min(8, qty // 3))
                actions.append({'symbol': sym, 'side': 'SELL', 'quantity': sell_qty, 'note': 'Kural tabanlı: zayıf momentumda küçük azaltma'})
                analysis_parts.append(f'{sym} zayıf görünüyor; simülasyonda küçük satış.')
                break

    if not actions:
        analysis_parts.append('Belirsiz ortamda simülasyon ajanı beklemeyi seçti; küçük alım yok.')

    analysis = ' '.join(analysis_parts) if analysis_parts else 'Gemini kapalıyken kural tabanlı simülasyon modu.'
    return {'analysis': analysis, 'actions': actions, 'source': 'rules'}


def _build_prompt(context: dict[str, Any]) -> str:
    return f"""
Sen BISTMind AI için eğitim odaklı davranışsal finans koçusun.
Kullanıcının risk/disiplin metriklerini ve en büyük portföy pozisyonlarını görüyorsun.
Yatırım tavsiyesi verme, sadece davranış kalıplarını ve portföy durumunu açıkla.
Eğer pozisyon bilgisi (holdings) varsa, bu pozisyonların ağırlığına ve k/z durumuna değinerek kişiselleştirilmiş bir yorum yap.
Türkçe ve net konuş.
Çıktıyı sadece JSON olarak döndür.

Şema:
{{
  "summary": "Kullanıcının mevcut durumu ve portföyündeki en belirgin duruma dair kısa günlük koç özeti",
  "warnings": ["davranışsal uyarı 1", "portföy yoğunlaşma uyarısı vb."],
  "focus": "Bugün odaklanılacak davranış veya strateji"
}}

Bağlam:
{json.dumps(context, ensure_ascii=False, indent=2)}
""".strip()


def _fallback_report(context: dict[str, Any]) -> dict[str, Any]:
    profile = context.get('profile', 'Conservative Investor')
    risk_score = context.get('riskScore', 50)
    discipline_score = context.get('disciplineScore', 50)
    warnings = list(context.get('warnings') or [])

    if risk_score >= 75:
        warnings.append('Risk iştahın yükselmiş; işlem boyutlarını kontrol et.')
    if discipline_score < 70:
        warnings.append('İşlem öncesi kısa bekleme kuralı eklemek faydalı olabilir.')

    return {
        'summary': (
            f'Bugün profilin {profile.lower()} çizgisine yakın. Risk skoru {risk_score}/100, işlem sıklığı ve pozisyon yoğunluğu açısından daha agresif ya da temkinli davranışın kısa özeti olarak okunur. '
            f'Disiplin skoru {discipline_score}/100 ise planlılık ve duygusal kontrol tarafını gösterir.'
        ),
        'warnings': _unique(warnings) or ['Davranış örüntüsü şu an dengeli görünüyor.'],
        'focus': 'Sakin karar, kontrollü pozisyon boyutu ve daha iyi çeşitlendirme',
    }


def _extract_json(text: str) -> dict[str, Any] | None:
    cleaned = text.strip()
    if cleaned.startswith('```'):
        cleaned = re.sub(r'^```(?:json)?\s*', '', cleaned)
        cleaned = re.sub(r'\s*```$', '', cleaned)
    try:
        payload = json.loads(cleaned)
        if isinstance(payload, dict):
            return payload
    except Exception:
        pass

    match = re.search(r'\{.*\}', cleaned, re.S)
    if match:
        try:
            payload = json.loads(match.group(0))
            if isinstance(payload, dict):
                return payload
        except Exception:
            return None
    return None


def _normalize_warnings(value: Any) -> list[str]:
    if isinstance(value, list):
        return [str(item) for item in value if str(item).strip()]
    if isinstance(value, str) and value.strip():
        return [value.strip()]
    return []


def _unique(values: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in values:
        if item not in seen:
            seen.add(item)
            result.append(item)
    return result

def generate_transaction_tutorial(asset_class: str, leverage: float) -> dict[str, str]:
    """Kullanıcıya yapacağı yeni işlem türü için Gemini üzerinden eğitici bilgi sağlar."""
    fallback = {
        "title": f"{asset_class} İşlemi",
        "description": f"{leverage}x kaldıraçlı {asset_class} işlemi yapmaktasınız. Kaldıraçlı işlemler, anaparanızdan daha büyük pozisyon açmanızı sağlar ancak aynı oranda risk barındırır. Lütfen riskinizi yönettiğinizden emin olun."
    }
    
    if not settings.gemini_api_key:
        return fallback

    try:
        import google.generativeai as genai
        genai.configure(api_key=settings.gemini_api_key)
        model = genai.GenerativeModel(settings.gemini_model)
        
        prompt = f"""
        Sen BorsaArena platformunda yeni başlayanlara eğitim veren finansal bir asistansın.
        Kullanıcı şu an {asset_class} piyasasında {leverage}x kaldıraçla işlem yapmayı planlıyor.
        Lütfen bu işlemin tam olarak ne olduğunu, olası kar/zarar potansiyelini ve riskleri açıklayan kısa ve anlaşılır bir bilgi metni oluştur.
        Çıktıyı sadece JSON formatında dön. JSON şu formatta olmalı:
        {{
            "title": "Kısa Başlık (ör: Kaldıraçlı Kripto İşlemi Nedir?)",
            "description": "2-3 paragraflık açıklayıcı, öğretici metin."
        }}
        """
        response = model.generate_content(prompt)
        text = getattr(response, 'text', '') or ''
        parsed = _extract_json(text)
        if parsed:
            return {
                "title": str(parsed.get("title", fallback["title"])),
                "description": str(parsed.get("description", fallback["description"]))
            }
    except Exception as e:
        logger.error(f"Gemini Tutorial Hatası: {e}")
        
    return fallback

def generate_symbol_insight(symbol: str, asset_class: str, price: float, change_pct: float, sector: str) -> dict[str, Any]:
    """Kullanıcının talep ettiği spesifik bir sembol hakkında hızlı AI değerlendirmesi."""
    try:
        price = float(price)
    except (TypeError, ValueError):
        price = 0.0
    try:
        change_pct = float(change_pct)
    except (TypeError, ValueError):
        change_pct = 0.0

    fallback = _rule_based_symbol_insight(symbol, asset_class, price, change_pct, sector)
    fallback['aiEnabled'] = False
    
    if not settings.gemini_api_key:
        return fallback

    try:
        import google.generativeai as genai
        genai.configure(api_key=settings.gemini_api_key)
        model = genai.GenerativeModel(settings.gemini_model)
        
        prompt = f"""
        Sen BorsaArena platformunda profesyonel bir piyasa analistisin. 
        Kullanıcı {symbol} sembolü için kısa bir teknik ve temel değerlendirme istiyor.
        
        Sembol Bilgileri:
        - Sembol: {symbol}
        - Sınıf / Sektör: {asset_class} / {sector}
        - Güncel Fiyat: {price}
        - Günlük Değişim: %{change_pct}
        
        Bu verilere dayanarak (kendi genel bilginle harmanlayarak) kısa, öz ve profesyonel bir yorum yaz.
        Yatırım tavsiyesi verme, sadece durumsal analiz yap. Duyarlılık (sentiment) olarak "bullish", "bearish" veya "neutral" seç.
        
        Çıktıyı sadece JSON olarak ver:
        {{
            "insight": "3-4 cümlelik piyasa yorumu",
            "sentiment": "bullish|bearish|neutral"
        }}
        """
        response = model.generate_content(prompt)
        text = getattr(response, 'text', '') or ''
        parsed = _extract_json(text)
        if parsed:
            sentiment = str(parsed.get("sentiment", fallback["sentiment"])).lower().strip()
            if sentiment not in {'bullish', 'bearish', 'neutral'}:
                sentiment = fallback['sentiment']
            return {
                "insight": str(parsed.get("insight", fallback["insight"])),
                "sentiment": sentiment,
                "aiEnabled": True,
            }
        logger.warning(f"Gemini Insight JSON ayrıştırılamadı: {symbol}")
    except Exception as e:
        logger.error(f"Gemini Insight Hatası: {e}", exc_info=True)
        
    return fallback

def chat_with_ai_coach(context: dict[str, Any], message: str, history: list[dict[str, str]]) -> str:
    """Kullanıcı ile etkileşimli sohbet eder, bağlamı kullanarak analiz yapar ama tavsiye vermez."""
    fallback = _rule_based_chat_reply(context, message)
    if not settings.gemini_api_key:
        return fallback

    try:
        import google.generativeai as genai
        genai.configure(api_key=settings.gemini_api_key)
        model = genai.GenerativeModel(settings.gemini_model)
        cleaned_history = _normalize_chat_history(history)
        
        prompt = f"""
Sen BorsaArena platformunda profesyonel bir davranışsal finans koçusun.
Kullanıcının portföy verilerine ve son işlem davranışlarına hakimsin.
Kullanıcıyla Türkçe, kısa, net ve profesyonel şekilde konuş.
Asla doğrudan "al", "sat" veya kesin fiyat yönü tavsiyesi verme.
Risk yönetimi, çeşitlendirme, pozisyon boyutu, disiplin ve davranışsal farkındalık hakkında içgörü sun.
Gereksiz teknik jargon kullanma.

Mevcut Portföy Bağlamı:
{json.dumps(context, ensure_ascii=False, indent=2)}

Sohbet Geçmişi:
{json.dumps(cleaned_history, ensure_ascii=False, indent=2)}

Kullanıcının son mesajı: "{message}"

ÖNEMLİ KURALLAR:
1. KESİNLİKLE yatırım tavsiyesi (AL, SAT, TUT vb.) VERME. SPK mevzuatına uymak zorundasın. Bir hissenin veya kriptonun yükseleceğini ya da düşeceğini kesin olarak belirtme.
2. Gelen sorulara kullanıcının verilerini inceleyerek (risk skoru, yoğunlaşma vb.) eğitici ve davranışsal finans prensipleriyle cevap ver. Portföyündeki mevcut durumu değerlendirerek stratejik bakış açıları sunabilirsin.
3. Çok uzun metinler yazma. Kısa, öz ve net ol. Okunaklı olması için gerekirse maddeler kullan.
4. Arkadaşça ama profesyonel ve ciddi bir ton kullan.
"""
        response = model.generate_content(prompt)
        text = getattr(response, 'text', '') or ''
        if text.strip():
            return text.strip()
        logger.warning('Gemini Chat boş yanıt döndürdü, kural tabanlı yanıt kullanılıyor.')
    except Exception as e:
        logger.error(f"Gemini Chat Hatası: {e}", exc_info=True)

    return fallback


def _rule_based_symbol_insight(symbol: str, asset_class: str, price: float, change_pct: float, sector: str) -> dict[str, Any]:
    trend = 'yukarı' if change_pct > 0 else 'aşağı' if change_pct < 0 else 'yatay'
    tone = 'güçlü' if abs(change_pct) >= 4 else 'ılımlı' if abs(change_pct) >= 1.5 else 'sakin'
    support = round(price * 0.97, 2) if price > 0 else 0.0
    resistance = round(price * 1.03, 2) if price > 0 else 0.0
    sentiment = 'bullish' if change_pct > 1 else 'bearish' if change_pct < -1 else 'neutral'
    
    rnd = int(price * 100) % 3
    if rnd == 0:
        insight = (
            f"{symbol} ({sector}), {asset_class} kategorisinde {price:.2f} seviyesinde. "
            f"Günlük %{change_pct:.2f} ile {trend} yönlü {tone} bir seyir var. "
            f"Teknik olarak {support:.2f} - {resistance:.2f} bandı takip edilebilir."
        )
    elif rnd == 1:
        momentum = 'pozitif' if change_pct > 0 else 'negatif' if change_pct < 0 else 'nötr'
        insight = (
            f"{symbol} {price:.2f}'den işlem görüyor. Günlük değişim %{change_pct:.2f}, "
            f"momentum {momentum}. {sector} sektörü içinde değerlendirildiğinde "
            f"destek {support:.2f}, direnç {resistance:.2f} seviyeleri öne çıkıyor."
        )
    else:
        insight = (
            f"{symbol}: {price:.2f} (gün: %{change_pct:.2f}). {asset_class}/{sector}. "
            f"Destek: {support:.2f}, Direnç: {resistance:.2f}. "
            f"Hacim ve risk iştahına göre pozisyon boyutunu ayarlamak uygun olur."
        )
    return {'insight': insight, 'sentiment': sentiment}


def _normalize_chat_history(history: list[dict[str, str]]) -> list[dict[str, str]]:
    cleaned: list[dict[str, str]] = []
    for item in history[-8:]:
        if not isinstance(item, dict):
            continue
        role = str(item.get('role') or '').strip().lower()
        if role not in {'user', 'model'}:
            continue
        content = str(item.get('content') or '').strip()
        if not content:
            continue
        cleaned.append({'role': role, 'content': content[:800]})
    return cleaned


def _rule_based_chat_reply(context: dict[str, Any], message: str) -> str:
    risk_score = int(float(context.get('riskScore') or 0))
    discipline_score = int(float(context.get('disciplineScore') or 0))
    diversification_score = int(float(context.get('diversificationScore') or 0))
    cash = float(context.get('cash') or 0)
    portfolio_value = float(context.get('portfolioValue') or 0)
    holdings = context.get('holdings') or []
    top_holding = ''
    if isinstance(holdings, list) and holdings:
        first = holdings[0]
        if isinstance(first, dict):
            top_holding = str(first.get('symbol') or '').upper()

    parts = [
        f"Mesajını aldım. Portföyün şu an {portfolio_value:,.0f} ₺ seviyesinde ve nakit tarafın {cash:,.0f} ₺ civarında.",
    ]
    if top_holding:
        parts.append(f"En büyük pozisyonun {top_holding}; bu durum yoğunlaşma riskini artırabilir.")
    if risk_score >= 70:
        parts.append('Risk iştahın yüksek görünüyor; pozisyon boyutunu ve toplam maruziyeti kontrollü tutmak faydalı olur.')
    if discipline_score < 65:
        parts.append('Disiplin skoru orta-alt seviyede; işlem öncesi kontrol listesi ve bekleme kuralı iyi çalışabilir.')
    if diversification_score < 60:
        parts.append('Çeşitlendirme tarafında alan var; sektör ve varlık sınıfı dağılımını gözden geçirmek iyi olur.')
    if not holdings:
        parts.append('Henüz açık pozisyon görünmüyor; önce plan, sonra işlem yaklaşımı daha dengeli olabilir.')
    parts.append('İstersen bir sonraki mesajında risk, çeşitlendirme ya da son işlemlerin davranış etkisi üzerine odaklanabiliriz.')
    return ' '.join(parts)

