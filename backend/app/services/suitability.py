from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger('suitability')

QUESTIONS = [
    {
        'id': 'knowledge',
        'question': 'Sermaye piyasası ürünleri hakkındaki bilgi seviyeniz nedir?',
        'options': [
            {'value': 'a', 'label': 'Hiç bilgim yok', 'score': 0},
            {'value': 'b', 'label': 'Temel seviyede bilgi sahibiyim', 'score': 1},
            {'value': 'c', 'label': 'Orta seviyede bilgi sahibiyim', 'score': 2},
            {'value': 'd', 'label': 'İleri seviyede bilgi sahibiyim', 'score': 4},
        ],
    },
    {
        'id': 'experience',
        'question': 'Hisse senedi, fon, tahvil veya türev ürünlerde işlem deneyiminiz nedir?',
        'options': [
            {'value': 'a', 'label': 'Hiç işlem yapmadım', 'score': 0},
            {'value': 'b', 'label': '1 yıldan az', 'score': 1},
            {'value': 'c', 'label': '1-3 yıl arası', 'score': 2},
            {'value': 'd', 'label': '3 yıldan fazla', 'score': 4},
        ],
    },
    {
        'id': 'objective',
        'question': 'Yatırım yapmaktaki temel amacınız nedir?',
        'options': [
            {'value': 'a', 'label': 'Anaparayı korumak', 'score': 0},
            {'value': 'b', 'label': 'Düzenli gelir / temettü', 'score': 1},
            {'value': 'c', 'label': 'Orta vadeli değer artışı', 'score': 3},
            {'value': 'd', 'label': 'Yüksek getiri ve aktif işlem', 'score': 4},
        ],
    },
    {
        'id': 'horizon',
        'question': 'Yatırımlarınızı ne kadar süreyle tutmayı planlıyorsunuz?',
        'options': [
            {'value': 'a', 'label': '1 aydan kısa', 'score': 4},
            {'value': 'b', 'label': '1-6 ay arası', 'score': 3},
            {'value': 'c', 'label': '6-12 ay arası', 'score': 2},
            {'value': 'd', 'label': '1 yıldan uzun', 'score': 0},
        ],
    },
    {
        'id': 'frequency',
        'question': 'Ne sıklıkta işlem yapmayı planlıyorsunuz?',
        'options': [
            {'value': 'a', 'label': 'Günlük / çok sık', 'score': 4},
            {'value': 'b', 'label': 'Haftada birkaç kez', 'score': 3},
            {'value': 'c', 'label': 'Ayda birkaç kez', 'score': 1},
            {'value': 'd', 'label': 'Nadiren', 'score': 0},
        ],
    },
    {
        'id': 'loss_tolerance',
        'question': 'Yatırımınızın değeri kısa vadede %20 düşerse ne yaparsınız?',
        'options': [
            {'value': 'a', 'label': 'Pozisyonun tamamını kapatırım', 'score': 0},
            {'value': 'b', 'label': 'Bir kısmını satarım', 'score': 1},
            {'value': 'c', 'label': 'Beklerim, panik yapmam', 'score': 3},
            {'value': 'd', 'label': 'Alım yaparak ortalama maliyet düşürürüm', 'score': 4},
        ],
    },
    {
        'id': 'liquidity',
        'question': 'Önümüzdeki dönemde nakde çevirme ihtiyacınız ne düzeydedir?',
        'options': [
            {'value': 'a', 'label': 'Çok yüksek, kısa vadede nakit gerekebilir', 'score': 0},
            {'value': 'b', 'label': 'Orta, zaman zaman nakit ihtiyacım olur', 'score': 1},
            {'value': 'c', 'label': 'Düşük, parayı daha uzun süre tutabilirim', 'score': 3},
            {'value': 'd', 'label': 'Çok düşük, uzun vadeli yatırımcıyım', 'score': 4},
        ],
    },
    {
        'id': 'income',
        'question': 'Aylık gelir ve yatırım yapılabilir kaynak durumunuzu nasıl değerlendirirsiniz?',
        'options': [
            {'value': 'a', 'label': 'Düzenli gelirim yok', 'score': 0},
            {'value': 'b', 'label': 'Asgari ücret veya altı', 'score': 1},
            {'value': 'c', 'label': 'Orta düzey gelir', 'score': 2},
            {'value': 'd', 'label': 'Yüksek gelir / birden fazla gelir kaynağı', 'score': 4},
        ],
    },
    {
        'id': 'leverage',
        'question': 'Kaldıraçlı ürünler, VIOP veya varantlar hakkında deneyiminiz var mı?',
        'options': [
            {'value': 'a', 'label': 'Ne olduğunu bilmiyorum', 'score': 0},
            {'value': 'b', 'label': 'Biliyorum ama kullanmadım', 'score': 1},
            {'value': 'c', 'label': 'Sınırlı deneyimim var', 'score': 2},
            {'value': 'd', 'label': 'Düzenli kullanıyorum', 'score': 4},
        ],
    },
    {
        'id': 'reaction',
        'question': 'Piyasalarda ani bir dalgalanma olduğunda tipik tepkiniz nedir?',
        'options': [
            {'value': 'a', 'label': 'Hemen pozisyon kapatırım', 'score': 0},
            {'value': 'b', 'label': 'Hızlı alım yaparım', 'score': 4},
            {'value': 'c', 'label': 'Planımı tekrar kontrol ederim', 'score': 2},
            {'value': 'd', 'label': 'Piyasayı izleyip sakin kalırım', 'score': 1},
        ],
    },
]


def _calculate_profile(total_score: int) -> dict[str, Any]:
    if total_score <= 10:
        return {
            'profile': 'Muhafazakar',
            'profile_en': 'Conservative Investor',
            'description': 'Düşük risk toleransına sahipsiniz. Anapara koruma odaklı, düşük volatiliteli yatırım araçları sizin için daha uygundur.',
            'riskLevel': 'dusuk',
            'riskScore': 20,
            'recommendedProducts': ['Para piyasası fonları', 'Kısa vadeli borçlanma araçları', 'Büyük ölçekli ve istikrarlı hisseler'],
        }
    elif total_score <= 16:
        return {
            'profile': 'Dengeli',
            'profile_en': 'Balanced Investor',
            'description': 'Orta düzey risk alabilirsiniz. Hisse senedi ve borçlanma araçları arasında dengeli bir portföy size uygun olabilir.',
            'riskLevel': 'orta',
            'riskScore': 45,
            'recommendedProducts': ['Dengeli fonlar', 'Temettü hisseleri', 'Endeks ağırlıklı portföyler'],
        }
    elif total_score <= 22:
        return {
            'profile': 'Agresif',
            'profile_en': 'Risk Seeker',
            'description': 'Yüksek risk toleransınız var. Büyüme odaklı hisse senetleri ve yüksek riskli enstrümanlar portföyünüzde yer alabilir.',
            'riskLevel': 'yuksek',
            'riskScore': 70,
            'recommendedProducts': ['Büyüme hisseleri', 'Sektör odaklı fonlar', 'Seçici VIOP işlemleri'],
        }
    else:
        return {
            'profile': 'Spekülatif',
            'profile_en': 'Speculative Trader',
            'description': 'Çok yüksek risk alabiliyorsunuz. Kaldıraçlı işlemler, kripto paralar ve türev ürünler gibi spekülatif araçlara yatkınsınız.',
            'riskLevel': 'cok_yuksek',
            'riskScore': 90,
            'recommendedProducts': ['Varantlar', 'VIOP', 'Yüksek volatiliteye sahip hisseler'],
        }


def get_questions() -> list[dict[str, Any]]:
    sorular = []
    for q in QUESTIONS:
        sorular.append({
            'id': q['id'],
            'question': q['question'],
            'options': [{'value': o['value'], 'label': o['label']} for o in q['options']],
        })
    return sorular


def evaluate_answers(answers: dict[str, str]) -> dict[str, Any]:
    total = 0
    details = []

    for q in QUESTIONS:
        qid = q['id']
        selected = answers.get(qid, '')
        matched = [o for o in q['options'] if o['value'] == selected]
        if matched:
            total += matched[0]['score']
            details.append({
                'questionId': qid,
                'selected': selected,
                'score': matched[0]['score'],
            })

    result = _calculate_profile(total)
    result.update({
        'totalScore': total,
        'maxScore': sum(max(o['score'] for o in q['options']) for q in QUESTIONS),
        'details': details,
        'answers': answers,
    })
    return result
