import { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  BookOpen,
  CandlestickChart,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Coins,
  GraduationCap,
  Landmark,
  LineChart,
  PiggyBank,
  Scale,
  Shield,
  Target,
  WalletCards,
} from 'lucide-react';
import { apiFetch } from '../api';
import { Panel } from './DashboardPanels';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
const LESSON_STORAGE_KEY = 'borsaarena_academy_progress_v1';
const QUIZ_STORAGE_KEY = 'borsaarena_academy_quiz_v1';
const PASS_SCORE = 70;

type AcademyLevel = 'Baslangic' | 'Orta' | 'Ileri';

type Lesson = {
  id: string;
  title: string;
  duration: string;
  level: AcademyLevel;
  summary: string;
  outcomes: string[];
};

type QuizQuestion = {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  rationale: string;
};

type CourseQuiz = {
  id: string;
  title: string;
  questions: QuizQuestion[];
};

type Course = {
  id: string;
  title: string;
  subtitle: string;
  icon: JSX.Element;
  lessons: Lesson[];
  quiz: CourseQuiz;
};

type QuizResult = {
  score: number;
  passed: boolean;
  totalQuestions: number;
  correctAnswers: number;
  completedAt: string;
};

type LessonCheckpoint = {
  prompt: string;
  options: string[];
  answerIndex: number;
  rationale: string;
};

const courses: Course[] = [
  {
    id: 'temel',
    title: 'Borsa ve piyasa temelleri',
    subtitle: 'Hisse, endeks, emir ve piyasa altyapisi',
    icon: <Landmark className="h-5 w-5" />,
    lessons: [
      {
        id: 'temel-borsa-nedir',
        title: 'Borsa nasil calisir?',
        duration: '8 dk',
        level: 'Baslangic',
        summary: 'Pay senedi, endeks, seans ve fiyat olusumunu sade bir cerceveyle ogren.',
        outcomes: ['Pay sahipligini yorumlama', 'Endeks ve sektor ayrimini anlama', 'Seans saatlerini okuma'],
      },
      {
        id: 'temel-emir-turleri',
        title: 'Emir turleri',
        duration: '10 dk',
        level: 'Baslangic',
        summary: 'Piyasa, limit ve bekleyen emir davranisinin yatirim kararina etkisini kavra.',
        outcomes: ['Fiyat kaymasi riskini gorme', 'Limit emri dogru konumlama', 'Likidite etkisini fark etme'],
      },
      {
        id: 'temel-portfoy-okuma',
        title: 'Portfoy ekrani okuma',
        duration: '7 dk',
        level: 'Baslangic',
        summary: 'Nakit, maliyet, kar/zarar ve agirlik alanlarini birlikte degerlendir.',
        outcomes: ['Ortalama maliyet hesaplama', 'Gerceklesen ve acik P/Z ayrimi', 'Agirlik yuzdesini yorumlama'],
      },
    ],
    quiz: {
      id: 'quiz-temel',
      title: 'Temel Piyasa Testi',
      questions: [
        {
          id: 'q-temel-1',
          prompt: 'Limit emir kullanmanin temel amaci nedir?',
          options: ['Islemi kesinlestirmek', 'Fiyati kontrol etmek', 'Komisyonu sifirlamak', 'Seans suresini uzatmak'],
          answerIndex: 1,
          rationale: 'Limit emir, islemin hangi fiyat veya daha iyisinden gerceklesmesini kontrol eder.',
        },
        {
          id: 'q-temel-2',
          prompt: 'Portfoyde agirlik yuzdesi hangi konuda kritik bir metriktir?',
          options: ['Yalnizca vergi takibi', 'Risk dagilimi', 'Temettu takvimi', 'Haber hizi'],
          answerIndex: 1,
          rationale: 'Varlik agirliklari, portfoyun tek hisse veya tek sektore asiri yuklenmesini gosterir.',
        },
      ],
    },
  },
  {
    id: 'risk',
    title: 'Risk ve sermaye yonetimi',
    subtitle: 'Pozisyon boyutu, cesitlendirme ve kayip kontrolu',
    icon: <Shield className="h-5 w-5" />,
    lessons: [
      {
        id: 'risk-pozisyon-boyutu',
        title: 'Pozisyon boyutu',
        duration: '9 dk',
        level: 'Baslangic',
        summary: 'Tek islemde ne kadar risk alinacagini planli sekilde belirle.',
        outcomes: ['Portfoy yuzdesiyle dusunme', 'Tek hisse yogunlasmasini sinirlama', 'Nakit tamponu ayirma'],
      },
      {
        id: 'risk-cesitlendirme',
        title: 'Cesitlendirme',
        duration: '11 dk',
        level: 'Orta',
        summary: 'Sektor, varlik sinifi ve korelasyon etkisini portfoy dayanikliligi icin kullan.',
        outcomes: ['Sektor riskini dagitma', 'BIST, fon ve emtia ayrimi', 'Ayni hikayeye fazla maruz kalmama'],
      },
      {
        id: 'risk-stop-plan',
        title: 'Zarar kes ve senaryo plani',
        duration: '12 dk',
        level: 'Orta',
        summary: 'Isleme girmeden once gecersiz kalma kosulunu ve aksiyon planini yaz.',
        outcomes: ['Stop seviyesini gerekcelendirme', 'Risk/odul oranini kurma', 'Panik kararlarini azaltma'],
      },
    ],
    quiz: {
      id: 'quiz-risk',
      title: 'Risk Kontrol Testi',
      questions: [
        {
          id: 'q-risk-1',
          prompt: 'Tek bir islemde asiri zarar riskini azaltmanin en dogru yolu hangisidir?',
          options: ['Pozisyon boyutunu sinirlamak', 'Kaldiraci artirmak', 'Tum portfoyu tek hisseye almak', 'Stop kullanmamak'],
          answerIndex: 0,
          rationale: 'Pozisyon boyutu siniri, tek bir islemin portfoy uzerindeki etkisini kontrol altina alir.',
        },
        {
          id: 'q-risk-2',
          prompt: 'Cesitlendirme neyi azaltmaya yardim eder?',
          options: ['Piyasa saatlerini', 'Sektor yogunlasmasi riskini', 'Komisyon oranini', 'Temettu tarihlerini'],
          answerIndex: 1,
          rationale: 'Cesitlendirme, belirli bir sektor ya da temaya bagimli kayiplari sinirlar.',
        },
      ],
    },
  },
  {
    id: 'analiz',
    title: 'Temel ve teknik analiz',
    subtitle: 'Bilanco okuma, grafik ve degerleme disiplini',
    icon: <LineChart className="h-5 w-5" />,
    lessons: [
      {
        id: 'analiz-bilanco',
        title: 'Bilanco okuma girisi',
        duration: '14 dk',
        level: 'Orta',
        summary: 'Gelir, kar, borc ve nakit akisini ilk bakista filtrelemeyi ogren.',
        outcomes: ['Ciro ve marj ayrimi', 'Borcluluk sinyalleri', 'Surdurulebilir kar kalitesi'],
      },
      {
        id: 'analiz-teknik',
        title: 'Trend, destek ve direnc',
        duration: '13 dk',
        level: 'Orta',
        summary: 'Grafikte fiyat davranisini tahmin degil, risk planlama araci olarak kullan.',
        outcomes: ['Trend yonunu belirleme', 'Destek/direnc bolgesi cizme', 'Hacimle teyit arama'],
      },
      {
        id: 'analiz-degerleme',
        title: 'Carpanlarla degerleme',
        duration: '15 dk',
        level: 'Ileri',
        summary: 'F/K, FD/FAVOK ve PD/DD gibi carpanlari sektor baglaminda yorumla.',
        outcomes: ['Ucuzluk tuzagini fark etme', 'Sektor karsilastirmasi yapma', 'Buyume beklentisini ayirma'],
      },
    ],
    quiz: {
      id: 'quiz-analiz',
      title: 'Analiz Yetkinlik Testi',
      questions: [
        {
          id: 'q-analiz-1',
          prompt: 'Destek-direnc seviyeleri en dogru nasil kullanilir?',
          options: ['Kesin fiyat tahmini icin', 'Risk plani ve senaryo yonetimi icin', 'Temettu hesabi icin', 'Vergi planlamasi icin'],
          answerIndex: 1,
          rationale: 'Destek/direnc seviyeleri, giris-cikis ve zarar kes planini yapilandirmak icin kullanilir.',
        },
        {
          id: 'q-analiz-2',
          prompt: 'F/K carpanini degerlendirirken en kritik ek adim nedir?',
          options: ['Sadece tek yil verisine bakmak', 'Sektor ve buyume ile karsilastirma yapmak', 'Hacmi yok saymak', 'Sadece haber basliklarini okumak'],
          answerIndex: 1,
          rationale: 'Carpanlar tek basina degil; sektor ortalamasi ve buyume beklentisiyle birlikte okunur.',
        },
      ],
    },
  },
  {
    id: 'varliklar',
    title: 'Varlik siniflari',
    subtitle: 'Hisse, fon, kripto, emtia, doviz ve VIOP',
    icon: <WalletCards className="h-5 w-5" />,
    lessons: [
      {
        id: 'varlik-hisse-fon',
        title: 'Hisse ve fon farki',
        duration: '9 dk',
        level: 'Baslangic',
        summary: 'Tekil sirket riski ile profesyonel fon sepeti arasindaki farklari karsilastir.',
        outcomes: ['Fon mantigini kavrama', 'Yonetim ucreti etkisi', 'Likidite ve valor farki'],
      },
      {
        id: 'varlik-kripto-emtia',
        title: 'Kripto ve emtia',
        duration: '12 dk',
        level: 'Orta',
        summary: 'Yuksek oynaklik, 24 saat piyasa ve makro fiyatlayici etkilerini ayir.',
        outcomes: ['Volatiliteyi olcme', 'Dolar bazli dusunme', 'Haber etkisini sinirlama'],
      },
      {
        id: 'varlik-viop',
        title: 'VIOP ve kaldirac mantigi',
        duration: '16 dk',
        level: 'Ileri',
        summary: 'Teminat, kaldirac, long/short ve tasima risklerini simule ederek ogren.',
        outcomes: ['Teminat etkisini anlama', 'Zarar hizini fark etme', 'Pozisyon kapatma disiplini'],
      },
    ],
    quiz: {
      id: 'quiz-varliklar',
      title: 'Varlik Sinifi Testi',
      questions: [
        {
          id: 'q-varlik-1',
          prompt: 'Fonlarin hisseye gore temel avantaji nedir?',
          options: ['Her zaman daha yuksek getiri', 'Cesitlendirilmis profesyonel yonetim', 'Komisyonsuz islem', 'Vergiden tamamen muaf olma'],
          answerIndex: 1,
          rationale: 'Fonlar coklu varlikla cesitlendirme ve profesyonel yonetim sunar.',
        },
        {
          id: 'q-varlik-2',
          prompt: 'Kaldiracli urunlerde temel dikkat noktasi nedir?',
          options: ['Zarar buyuklugunun hizla artabilmesi', 'Getirinin garanti olmasi', 'Sadece uzun pozisyon acilabilmesi', 'Piyasa kapaliyken islem acik kalmamasi'],
          answerIndex: 0,
          rationale: 'Kaldirac, zarar ve teminat riskini de buyutur; disiplinli risk kontrolu gerekir.',
        },
      ],
    },
  },
  {
    id: 'davranis',
    title: 'Davranissal finans',
    subtitle: 'FOMO, panik, disiplin ve islem gunlugu',
    icon: <Target className="h-5 w-5" />,
    lessons: [
      {
        id: 'davranis-fomo',
        title: 'FOMO ve kalabalik etkisi',
        duration: '8 dk',
        level: 'Baslangic',
        summary: 'Kacirma korkusunun pozisyon boyutu ve zamanlama uzerindeki etkisini tanima.',
        outcomes: ['Duygu tetikleyicilerini yazma', 'Bekleme kurali koyma', 'Sosyal medya etkisini filtreleme'],
      },
      {
        id: 'davranis-gunluk',
        title: 'Islem gunlugu',
        duration: '10 dk',
        level: 'Orta',
        summary: 'Her islem icin sebep, risk, sonuc ve duygu notu tutarak davranis kalitesini artir.',
        outcomes: ['Karar nedenini kaydetme', 'Tekrarlayan hatalari bulma', 'Disiplin skorunu takip etme'],
      },
      {
        id: 'davranis-kayip',
        title: 'Kayip sonrasi karar',
        duration: '11 dk',
        level: 'Orta',
        summary: 'Intikam islemi ve panik satisi yerine once plan, sonra aksiyon rutinini kur.',
        outcomes: ['Mola kuralini kullanma', 'Kaybi analiz etme', 'Bir sonraki islemi yavaslatma'],
      },
    ],
    quiz: {
      id: 'quiz-davranis',
      title: 'Psikoloji ve Disiplin Testi',
      questions: [
        {
          id: 'q-davranis-1',
          prompt: 'FOMO doneminde en saglikli davranis hangisidir?',
          options: ['Plana bagli kalarak bekleme kurali uygulamak', 'Pozisyonu plansiz buyutmek', 'Tum nakitle anlik alim yapmak', 'Stoplari kaldirmak'],
          answerIndex: 0,
          rationale: 'FOMO ile tetiklenen plansiz islemler yerine yazili plana sadik kalmak risk yonetimini korur.',
        },
        {
          id: 'q-davranis-2',
          prompt: 'Islem gunlugu en cok neyi gelistirir?',
          options: ['Internet hizini', 'Duygu ve karar farkindaligini', 'Komisyon iadesini', 'Vergi muafiyetini'],
          answerIndex: 1,
          rationale: 'Gunluk, tekrar eden davranis hatalarini gorup daha disiplinli karar vermeyi destekler.',
        },
      ],
    },
  },
  {
    id: 'strateji',
    title: 'Strateji ve planlama',
    subtitle: 'Hedef, zaman ufku, dengeleme ve makro takip',
    icon: <PiggyBank className="h-5 w-5" />,
    lessons: [
      {
        id: 'strateji-hedef',
        title: 'Hedef ve zaman ufku',
        duration: '8 dk',
        level: 'Baslangic',
        summary: 'Kisa, orta ve uzun vadeli hedefleri ayni portfoyde karistirmadan planla.',
        outcomes: ['Hedef bazli dusunme', 'Nakit ihtiyacini ayirma', 'Vade uyumsuzlugunu azaltma'],
      },
      {
        id: 'strateji-dengeleme',
        title: 'Yeniden dengeleme',
        duration: '12 dk',
        level: 'Orta',
        summary: 'Portfoy agirliklari hedefinden saptiginda sistemli duzeltme yap.',
        outcomes: ['Agirlik hedefi koyma', 'Kar realizasyonunu planlama', 'Aylik kontrol rutini'],
      },
      {
        id: 'strateji-makro',
        title: 'Makro veri takibi',
        duration: '14 dk',
        level: 'Ileri',
        summary: 'Faiz, enflasyon, kur ve merkez bankasi kararlarini piyasa baglamina yerlestir.',
        outcomes: ['Takvim olusturma', 'Beklenti ve gerceklesen ayrimi', 'Makro haberde acele etmemek'],
      },
    ],
    quiz: {
      id: 'quiz-strateji',
      title: 'Strateji Uygulama Testi',
      questions: [
        {
          id: 'q-strateji-1',
          prompt: 'Yeniden dengelemenin ana amaci nedir?',
          options: ['Portfoyu hedef agirliklara geri getirmek', 'Her zaman en trend hisseyi almak', 'Vergiyi sifirlamak', 'Sadece nakitte kalmak'],
          answerIndex: 0,
          rationale: 'Yeniden dengeleme, portfoyun belirlenen risk profiline sadik kalmasini saglar.',
        },
        {
          id: 'q-strateji-2',
          prompt: 'Makro veri aciklamalarinda dogru yaklasim hangisidir?',
          options: ['Tek bir basliga gore hizli karar almak', 'Beklenti-gerceklesen farkini analiz etmek', 'Grafiklere hic bakmamak', 'Tum pozisyonlari ayni anda kapatmak'],
          answerIndex: 1,
          rationale: 'Verinin piyasa beklentisinden sapmasi fiyat reaksiyonlarini anlamada kritiktir.',
        },
      ],
    },
  },
];

const allLessons = courses.flatMap((course) =>
  course.lessons.map((lesson) => ({ ...lesson, courseId: course.id }))
);

function loadLocalProgress(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(LESSON_STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function loadQuizResults(): Record<string, QuizResult> {
  try {
    const parsed = JSON.parse(localStorage.getItem(QUIZ_STORAGE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalProgress(ids: string[]) {
  try {
    localStorage.setItem(LESSON_STORAGE_KEY, JSON.stringify(ids));
  } catch {}
}

function saveQuizResults(results: Record<string, QuizResult>) {
  try {
    localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(results));
  } catch {}
}

function formatDateText(iso?: string) {
  if (!iso) return 'Henuz test tamamlanmadi';
  const dt = new Date(iso);
  if (!Number.isFinite(dt.getTime())) return 'Henuz test tamamlanmadi';
  return dt.toLocaleDateString('tr-TR');
}

function levelChipClass(level: AcademyLevel): string {
  if (level === 'Baslangic') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (level === 'Orta') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

function getLessonCheckpoint(lesson: Lesson): LessonCheckpoint {
  const keyOutcome = lesson.outcomes[0] ?? lesson.summary;
  return {
    prompt: `${lesson.title} dersinin ana hedeflerinden biri hangisidir?`,
    options: [
      keyOutcome,
      'Plansiz ve kuralsiz sekilde islem acmak',
      'Risk yonetimini tamamen yok saymak',
    ],
    answerIndex: 0,
    rationale: 'Ders tamamlanmadan once temel hedefi dogru tanimlaman gerekir.',
  };
}

export function Academy() {
  const [completed, setCompleted] = useState<Set<string>>(() => new Set(loadLocalProgress()));
  const [quizResults, setQuizResults] = useState<Record<string, QuizResult>>(() => loadQuizResults());
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [openLessons, setOpenLessons] = useState<Set<string>>(new Set());
  const [viewedLessons, setViewedLessons] = useState<Set<string>>(new Set());
  const [lessonCheckAnswers, setLessonCheckAnswers] = useState<Record<string, number>>({});
  const [passedLessonChecks, setPassedLessonChecks] = useState<Set<string>>(new Set());
  const [activeQuizCourseId, setActiveQuizCourseId] = useState<string | null>(null);
  const [busyLesson, setBusyLesson] = useState<string | null>(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await apiFetch(`${API}/api/academy/progress`);
        if (!response.ok) throw new Error('progress');
        const json = await response.json();
        if (cancelled) return;
        const ids = Array.isArray(json.completedLessonIds) ? json.completedLessonIds : [];
        setCompleted(new Set(ids));
        saveLocalProgress(ids);
      } catch {
        if (!cancelled) setStatus('Sunucuya ulasilamadi; ilerleme bu tarayicida saklaniyor.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const totalLessons = allLessons.length;
  const completedCount = completed.size;
  const lessonProgressPct = totalLessons ? Math.round((completedCount / totalLessons) * 100) : 0;
  const passedQuizCount = courses.filter((course) => quizResults[course.id]?.passed).length;
  const quizProgressPct = Math.round((passedQuizCount / courses.length) * 100);
  const overallScore = Math.round((lessonProgressPct * 0.6) + (quizProgressPct * 0.4));

  const nextLesson = useMemo(() => allLessons.find((lesson) => !completed.has(lesson.id)), [completed]);
  const nextQuizCourse = useMemo(
    () => courses.find((course) => course.lessons.every((lesson) => completed.has(lesson.id)) && !quizResults[course.id]?.passed),
    [completed, quizResults]
  );

  async function toggleLesson(lessonId: string) {
    const nextCompleted = new Set(completed);
    const shouldComplete = !nextCompleted.has(lessonId);

    if (shouldComplete) {
      const hasViewed = viewedLessons.has(lessonId);
      const hasPassedCheck = passedLessonChecks.has(lessonId);
      if (!hasViewed || !hasPassedCheck) {
        setStatus('Dersi tamamlamak icin once icerigi ac ve mini kontrol sorusunu dogru cevapla.');
        return;
      }
    }

    if (shouldComplete) nextCompleted.add(lessonId);
    else nextCompleted.delete(lessonId);

    setCompleted(nextCompleted);
    saveLocalProgress(Array.from(nextCompleted));
    setBusyLesson(lessonId);
    setStatus(shouldComplete ? 'Ders tamamlandi.' : 'Tamamlandi isareti kaldirildi.');

    try {
      const response = await apiFetch(`${API}/api/academy/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lessonId, completed: shouldComplete }),
      });
      if (!response.ok) throw new Error('save');
      const json = await response.json();
      const ids = Array.isArray(json.completedLessonIds) ? json.completedLessonIds : Array.from(nextCompleted);
      setCompleted(new Set(ids));
      saveLocalProgress(ids);
    } catch {
      setStatus('Sunucu kaydi yapilamadi; ilerleme bu tarayicida saklandi.');
    } finally {
      setBusyLesson(null);
    }
  }

  function setAnswer(courseId: string, questionId: string, answerIndex: number) {
    setQuizAnswers((prev) => ({ ...prev, [`${courseId}:${questionId}`]: answerIndex }));
  }

  function toggleLessonOpen(lessonId: string) {
    setOpenLessons((prev) => {
      const next = new Set(prev);
      if (next.has(lessonId)) next.delete(lessonId);
      else next.add(lessonId);
      return next;
    });
    setViewedLessons((prev) => {
      const next = new Set(prev);
      next.add(lessonId);
      return next;
    });
  }

  function setLessonCheckAnswer(lesson: Lesson, answerIndex: number) {
    const checkpoint = getLessonCheckpoint(lesson);
    setLessonCheckAnswers((prev) => ({ ...prev, [lesson.id]: answerIndex }));
    setPassedLessonChecks((prev) => {
      const next = new Set(prev);
      if (answerIndex === checkpoint.answerIndex) {
        next.add(lesson.id);
      } else {
        next.delete(lesson.id);
      }
      return next;
    });
  }

  function submitQuiz(course: Course) {
    const answered = course.quiz.questions.map((question) => quizAnswers[`${course.id}:${question.id}`]);
    if (answered.some((value) => typeof value !== 'number')) {
      setStatus('Testi gondermek icin tum sorulari cevapla.');
      return;
    }
    const correctAnswers = course.quiz.questions.reduce((sum, question, index) => {
      return sum + (answered[index] === question.answerIndex ? 1 : 0);
    }, 0);
    const totalQuestions = course.quiz.questions.length;
    const score = Math.round((correctAnswers / totalQuestions) * 100);
    const passed = score >= PASS_SCORE;
    const nextResults = {
      ...quizResults,
      [course.id]: {
        score,
        passed,
        totalQuestions,
        correctAnswers,
        completedAt: new Date().toISOString(),
      },
    };
    setQuizResults(nextResults);
    saveQuizResults(nextResults);
    setStatus(
      passed
        ? `${course.title} testi basariyla tamamlandi (${score} puan).`
        : `${course.title} testi ${score} puan ile bitti. Gecmek icin en az ${PASS_SCORE} puan gerekli.`
    );
  }

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <header className="arena-card p-6 lg:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-arena-primaryLight px-3 py-1.5 text-xs font-semibold text-arena-primary">
              <BookOpen className="h-3.5 w-3.5" />
              Arena Akademi Pro
            </div>
            <h2 className="mt-4 font-display text-3xl font-bold text-arena-text">Profesyonel finans egitimi + test + sertifika akisi</h2>
            <p className="mt-3 text-sm text-arena-textSecondary leading-relaxed">
              Program 6 profesyonel modulu kapsar. Her modulde dersleri tamamladiktan sonra testi gecmen gerekir.
              Program bitiminde tum testler basariliysa Akademi Tamamlama rozeti acilir.
            </p>
          </div>
          <div className="grid min-w-[280px] gap-3 rounded-2xl border border-arena-border bg-white p-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">Genel akademi skoru</p>
                <p className="mt-1 font-display text-3xl font-bold text-arena-text">{overallScore}%</p>
              </div>
              <GraduationCap className="h-9 w-9 text-arena-primary" />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-arena-textMuted">
                <span>Ders ilerleme</span>
                <span>{lessonProgressPct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-arena-success transition-all duration-500" style={{ width: `${lessonProgressPct}%` }} />
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-arena-textMuted">
                <span>Test ilerleme</span>
                <span>{quizProgressPct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-arena-primary transition-all duration-500" style={{ width: `${quizProgressPct}%` }} />
              </div>
            </div>
            <p className="text-xs text-arena-textMuted">
              {completedCount}/{totalLessons} ders, {passedQuizCount}/{courses.length} test basarili
            </p>
          </div>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <Panel title="Sira sende" subtitle={nextLesson ? nextLesson.title : 'Tum dersler tamam'} icon={<CandlestickChart className="h-5 w-5" />}>
          <p className="text-sm text-arena-textSecondary leading-relaxed">
            {nextLesson
              ? nextLesson.summary
              : 'Ders asamasini bitirdin. Simdi testleri gecerek modulleri sertifikala.'}
          </p>
        </Panel>
        <Panel
          title="Sonraki test"
          subtitle={nextQuizCourse ? nextQuizCourse.quiz.title : 'Bekleyen test yok'}
          icon={<ClipboardCheck className="h-5 w-5" />}
        >
          <p className="text-sm text-arena-textSecondary leading-relaxed">
            {nextQuizCourse
              ? `${nextQuizCourse.title} modulu dersleri tamamlandi. Teste girerek modulu resmi olarak tamamlayabilirsin.`
              : 'Tum uygun testler tamamlandi. Eksik test acmak icin once ilgili dersleri bitir.'}
          </p>
        </Panel>
        <Panel title="Program standardi" subtitle="Kurumsal egitim mantigi" icon={<Scale className="h-5 w-5" />}>
          <p className="text-sm text-arena-textSecondary leading-relaxed">
            Her modul icin minimum gecme notu {PASS_SCORE}. Basarisiz testlerde dersleri gozden gecirip tekrar deneyebilirsin.
          </p>
        </Panel>
      </section>

      {status && <p className="text-sm font-medium text-arena-textSecondary">{status}</p>}

      <section className="grid gap-4 lg:grid-cols-3">
        <article className="arena-card p-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-arena-primaryLight text-arena-primary">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-arena-text">Piyasa Uzmanligi</h3>
              <p className="text-xs text-arena-textMuted">Temel, analiz, varlik siniflari</p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-arena-textSecondary">
            Hisse, fon, kripto ve VIOP tarafinda varlik bazli karar verme kasini guclendir.
          </p>
        </article>
        <article className="arena-card p-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-arena-text">Risk Disiplini</h3>
              <p className="text-xs text-arena-textMuted">Sermaye koruma ve pozisyon kontrolu</p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-arena-textSecondary">
            Zarar kes, pozisyon boyutu ve cesitlendirme adimlarini sistematik hale getir.
          </p>
        </article>
        <article className="arena-card p-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-700">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-arena-text">Davranis Ustaligi</h3>
              <p className="text-xs text-arena-textMuted">Psikoloji, plan ve sureklilik</p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-arena-textSecondary">
            FOMO ve panik etkisini azaltip karar kalitesini olculebilir hale getir.
          </p>
        </article>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        {courses.map((course) => {
          const doneInCourse = course.lessons.filter((lesson) => completed.has(lesson.id)).length;
          const coursePct = Math.round((doneInCourse / course.lessons.length) * 100);
          const canTakeQuiz = doneInCourse === course.lessons.length;
          const result = quizResults[course.id];
          const isQuizOpen = activeQuizCourseId === course.id;

          return (
            <Panel key={course.id} title={course.title} subtitle={`${course.subtitle} - ${coursePct}%`} icon={course.icon}>
              <div className="mb-5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-arena-primary transition-all duration-500" style={{ width: `${coursePct}%` }} />
              </div>

              <div className="space-y-3">
                {course.lessons.map((lesson) => {
                  const isDone = completed.has(lesson.id);
                  const isOpen = openLessons.has(lesson.id);
                  const hasViewed = viewedLessons.has(lesson.id);
                  const hasPassedCheck = passedLessonChecks.has(lesson.id);
                  const checkpoint = getLessonCheckpoint(lesson);
                  const selectedLessonCheck = lessonCheckAnswers[lesson.id];
                  return (
                    <article key={lesson.id} className="rounded-xl border border-arena-border bg-white p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-base font-bold text-arena-text">{lesson.title}</h3>
                            <span className={`arena-badge border ${levelChipClass(lesson.level)}`}>{lesson.level}</span>
                            <span className="arena-badge bg-arena-primaryLight text-arena-primary">{lesson.duration}</span>
                          </div>
                          <p className="mt-2 text-sm text-arena-textSecondary leading-relaxed">{lesson.summary}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => toggleLessonOpen(lesson.id)}
                            className="arena-btn arena-btn-primary whitespace-nowrap text-xs"
                          >
                            <BookOpen className="h-4 w-4" />
                            {isOpen ? 'Dersi Kapat' : 'Dersi Ac'}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleLesson(lesson.id)}
                            disabled={busyLesson === lesson.id}
                            className={`arena-btn whitespace-nowrap text-xs ${isDone ? 'arena-btn-success' : 'arena-btn-ghost'}`}
                          >
                            {isDone ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                            {busyLesson === lesson.id ? 'Kaydediliyor' : isDone ? 'Tamamlandi' : 'Tamamla'}
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                        <span className={`rounded-full border px-2.5 py-1 font-semibold ${hasViewed ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-arena-border bg-arena-hoverBg text-arena-textMuted'}`}>
                          {hasViewed ? 'Icerik acildi' : 'Icerik acilmadi'}
                        </span>
                        <span className={`rounded-full border px-2.5 py-1 font-semibold ${hasPassedCheck ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-arena-border bg-arena-hoverBg text-arena-textMuted'}`}>
                          {hasPassedCheck ? 'Mini kontrol gecti' : 'Mini kontrol bekliyor'}
                        </span>
                      </div>

                      {isOpen && (
                        <div className="mt-3 space-y-3 rounded-lg border border-arena-border bg-arena-hoverBg p-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-arena-textMuted">Ders Notu</p>
                            <p className="mt-1 text-sm text-arena-textSecondary leading-relaxed">{lesson.summary}</p>
                          </div>

                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-arena-textMuted">Mini Bilgi Kontrolu</p>
                            <p className="mt-1 text-sm font-semibold text-arena-text">{checkpoint.prompt}</p>
                            <div className="mt-2 grid gap-2">
                              {checkpoint.options.map((option, optionIndex) => {
                                const active = selectedLessonCheck === optionIndex;
                                return (
                                  <button
                                    key={`${lesson.id}-mini-${option}`}
                                    type="button"
                                    onClick={() => setLessonCheckAnswer(lesson, optionIndex)}
                                    className={`rounded-lg border px-3 py-2 text-left text-sm transition ${active ? 'border-arena-primary bg-arena-primaryLight text-arena-primary' : 'border-arena-border bg-white text-arena-textSecondary hover:bg-arena-hoverBg'}`}
                                  >
                                    {option}
                                  </button>
                                );
                              })}
                            </div>
                            {selectedLessonCheck === undefined ? (
                              <p className="mt-2 text-xs text-arena-textMuted">Bu kontrolu gecmeden ders tamamlanamaz.</p>
                            ) : selectedLessonCheck === checkpoint.answerIndex ? (
                              <p className="mt-2 text-xs font-semibold text-emerald-700">Dogru cevap. Dersi tamamlayabilirsin.</p>
                            ) : (
                              <p className="mt-2 text-xs font-semibold text-rose-700">Yanlis cevap. {checkpoint.rationale}</p>
                            )}
                          </div>
                        </div>
                      )}

                      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
                        {lesson.outcomes.map((outcome) => (
                          <li key={outcome} className="flex gap-2 text-xs leading-relaxed text-arena-textMuted">
                            <CheckCircle2 className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${isDone ? 'text-arena-success' : 'text-arena-primary'}`} aria-hidden />
                            <span>{outcome}</span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>

              <div className="mt-5 rounded-xl border border-arena-border bg-arena-hoverBg p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-display text-base font-bold text-arena-text">{course.quiz.title}</p>
                    <p className="text-xs text-arena-textMuted">
                      {course.quiz.questions.length} soru • Gecme notu {PASS_SCORE} • Son durum: {result ? `${result.score} puan` : 'Henuz girilmedi'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canTakeQuiz}
                    onClick={() => setActiveQuizCourseId(isQuizOpen ? null : course.id)}
                    className={`arena-btn text-xs ${canTakeQuiz ? 'arena-btn-primary' : 'arena-btn-ghost'}`}
                  >
                    <ClipboardCheck className="h-4 w-4" />
                    {isQuizOpen ? 'Testi Kapat' : 'Teste Basla'}
                  </button>
                </div>
                {!canTakeQuiz && <p className="mt-2 text-xs text-arena-textMuted">Testi acmak icin once moduldaki tum dersleri tamamla.</p>}
                {result && (
                  <div className="mt-3 rounded-lg border border-arena-border bg-white px-3 py-2 text-xs text-arena-textSecondary">
                    <p>
                      Son sonuc: <strong>{result.score}</strong> puan ({result.correctAnswers}/{result.totalQuestions}) • {result.passed ? 'Gecildi' : 'Tekrar gerekli'} • {formatDateText(result.completedAt)}
                    </p>
                  </div>
                )}

                {isQuizOpen && canTakeQuiz && (
                  <div className="mt-4 space-y-3">
                    {course.quiz.questions.map((question, idx) => {
                      const selected = quizAnswers[`${course.id}:${question.id}`];
                      return (
                        <div key={question.id} className="rounded-lg border border-arena-border bg-white p-3">
                          <p className="text-sm font-semibold text-arena-text">{idx + 1}. {question.prompt}</p>
                          <div className="mt-2 grid gap-2">
                            {question.options.map((option, optionIndex) => {
                              const active = selected === optionIndex;
                              return (
                                <button
                                  key={`${question.id}-${option}`}
                                  type="button"
                                  onClick={() => setAnswer(course.id, question.id, optionIndex)}
                                  className={`rounded-lg border px-3 py-2 text-left text-sm transition ${active ? 'border-arena-primary bg-arena-primaryLight text-arena-primary' : 'border-arena-border bg-white text-arena-textSecondary hover:bg-arena-hoverBg'}`}
                                >
                                  {option}
                                </button>
                              );
                            })}
                          </div>
                          {result && (
                            <p className="mt-2 text-xs text-arena-textMuted">Aciklama: {question.rationale}</p>
                          )}
                        </div>
                      );
                    })}
                    <button type="button" onClick={() => submitQuiz(course)} className="arena-btn arena-btn-success text-xs">
                      <BadgeCheck className="h-4 w-4" />
                      Testi Bitir ve Puanla
                    </button>
                  </div>
                )}
              </div>
            </Panel>
          );
        })}
      </div>

      <section className="arena-card p-5 lg:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-arena-border bg-arena-hoverBg px-3 py-1 text-xs font-semibold text-arena-textSecondary">
              <BadgeCheck className="h-3.5 w-3.5 text-arena-success" />
              Akademi Tamamlama Rozeti
            </p>
            <h3 className="mt-2 font-display text-xl font-bold text-arena-text">Program kapanis durumu</h3>
            <p className="mt-1 text-sm text-arena-textSecondary">
              Tum dersleri bitirip tum testleri en az {PASS_SCORE} puanla gectiginde profesyonel egitim rotasi tamamlanir.
            </p>
          </div>
          <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${completedCount === totalLessons && passedQuizCount === courses.length ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-arena-border bg-white text-arena-textSecondary'}`}>
            {completedCount === totalLessons && passedQuizCount === courses.length
              ? 'Tebrikler: Akademi tamamen tamamlandi.'
              : 'Rozet kilidi acik degil: Eksik ders veya test var.'}
          </div>
        </div>
      </section>
    </div>
  );
}